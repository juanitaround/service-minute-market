import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/status-badge";
import { useRoleFlags } from "@/hooks/use-auth";
import { useT } from "@/lib/i18n";
import { closingsQuery, ordersQuery, settingsQuery, teamMembersQuery } from "@/lib/queries";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cashClosing, feesByMethod } from "@/lib/cheques";
import { fmtDate, fmtEur, today } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/cash")({
  head: () => ({ meta: [{ title: "Kassa afsluiten — T.C Services portal" }, { name: "description", content: "Dagelijkse kassa-afsluiting van de cash administratiekosten." }, { property: "og:title", content: "Kassa afsluiten — T.C Services portal" }, { property: "og:description", content: "Dagelijkse kassa-afsluiting." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context: { queryClient: qc } }) => Promise.all([qc.ensureQueryData(ordersQuery()), qc.ensureQueryData(settingsQuery()), qc.ensureQueryData(closingsQuery()), qc.ensureQueryData(teamMembersQuery())]),
  component: CashPage,
  errorComponent: ({ error }: ErrorComponentProps) => <p className="text-destructive">{error instanceof Error ? error.message : "Error"}</p>,
  notFoundComponent: () => <p className="text-muted-foreground">404</p>,
});

function CashPage() {
  const { t, locale } = useT();
  const qc = useQueryClient();
  const { isAdmin } = useRoleFlags();
  const { data: orders } = useSuspenseQuery(ordersQuery());
  const { data: settings } = useSuspenseQuery(settingsQuery());
  const { data: closings } = useSuspenseQuery(closingsQuery());
  const [day, setDay] = useState(today());
  const [counted, setCounted] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const { data: members } = useSuspenseQuery(teamMembersQuery());
  const [member, setMember] = useState("");

  const existing = closings.find((c) => c.day === day);
  const previous = closings.find((c) => c.day < day);
  const opening = previous ? Number(previous.float_kept_eur) : 0;
  const cashIn = feesByMethod(orders.filter((o) => o.order_date === day)).cash;
  const floatTarget = Number(settings.cash_float_eur);
  const countedNum = counted.trim() === "" ? undefined : Math.max(0, Number(counted.replace(",", ".")) || 0);
  const c = cashClosing(opening, cashIn, floatTarget, countedNum);
  const eur = (n: number) => fmtEur(n, locale);

  async function close() {
    if (!member) { toast.error(t("team.pickMember")); return; }
    setBusy(true);
    const { data: u } = await supabase.auth.getUser();
    const row = { day, opening_float_eur: opening, cash_in_eur: cashIn, expected_eur: c.expected, counted_eur: countedNum ?? c.expected, float_kept_eur: c.keep, removed_eur: c.remove, notes: notes || null, closed_by: u.user?.id ?? null, closed_by_member: member };
    const r = existing ? await supabase.from("cash_closings").update(row).eq("id", existing.id) : await supabase.from("cash_closings").insert(row);
    setBusy(false);
    if (r.error) { toast.error(t("common.error"), { description: r.error.message }); return; }
    toast.success(t("cash.closed"));
    setCounted(""); setNotes("");
    qc.invalidateQueries({ queryKey: ["cash-closings"] });
  }

  const Box = ({ label, v, strong }: { label: string; v: number; strong?: boolean }) => (
    <div className={`rounded-xl border p-4 ${strong ? "bg-sidebar text-sidebar-foreground" : "bg-card"}`}>
      <div className="text-xs uppercase tracking-wide opacity-70">{label}</div>
      <div className={`font-display text-3xl font-bold tabular-nums ${strong ? "text-sidebar-primary" : ""}`}>{eur(v)}</div>
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t("cash.title")} />
      <p className="-mt-4 text-muted-foreground">{t("cash.hint")}</p>
      <div className="max-w-xs space-y-1.5"><Label htmlFor="day">{t("fee.day")}</Label><Input id="day" type="date" value={day} onChange={(e) => setDay(e.target.value)} /></div>
      {existing ? (
        <Card className="border-success">
          <CardContent className="space-y-3 pt-6">
            <p className="font-semibold">{t("cash.alreadyClosed")}</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Box label={t("cash.expected")} v={Number(existing.expected_eur)} />
              <Box label={t("cash.counted")} v={Number(existing.counted_eur)} />
              <Box label={t("cash.keep")} v={Number(existing.float_kept_eur)} />
              <Box label={t("cash.remove")} v={Number(existing.removed_eur)} strong />
            </div>
            {existing.closed_by_member && <p className="text-sm">{t("team.closedBy")}: <span className="font-medium">{members.find((m) => m.id === existing.closed_by_member)?.full_name ?? "—"}</span></p>}
            {existing.notes && <p className="text-sm text-muted-foreground">{existing.notes}</p>}
          </CardContent>
        </Card>
      ) : null}
      {(!existing || isAdmin) && (
        <Card>
          <CardContent className="space-y-4 pt-6">
            <div className="grid gap-3 sm:grid-cols-3">
              <Box label={t("cash.opening")} v={opening} />
              <Box label={t("cash.cashIn")} v={cashIn} />
              <Box label={t("cash.expected")} v={c.expected} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label htmlFor="counted">{t("cash.counted")}</Label><Input id="counted" type="number" min={0} step="0.01" inputMode="decimal" placeholder={String(c.expected)} value={counted} onChange={(e) => setCounted(e.target.value)} className="h-12 text-lg" /></div>
              <div className="space-y-1.5"><Label htmlFor="cnotes">{t("common.notes")}</Label><Textarea id="cnotes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
            </div>
            {countedNum !== undefined && c.difference !== 0 && (
              <p className={`font-semibold ${c.difference < 0 ? "text-destructive" : "text-success"}`}>{t("cash.difference")}: {c.difference > 0 ? "+" : ""}{eur(c.difference)}</p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <Box label={t("cash.keep")} v={c.keep} />
              <Box label={t("cash.remove")} v={c.remove} strong />
            </div>
            <div className="space-y-1.5">
              <Label>{t("team.closedBy")}</Label>
              <Select value={member} onValueChange={setMember}>
                <SelectTrigger aria-label={t("team.closedBy")} className="h-12"><SelectValue placeholder={t("team.pickMember")} /></SelectTrigger>
                <SelectContent>{members.filter((m) => m.active).map((m) => <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <Button className="h-12 w-full text-base" onClick={close} disabled={busy}>{t("cash.close")}</Button>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader><CardTitle className="text-lg">{t("cash.history")}</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="bg-muted text-muted-foreground"><tr><th className="px-4 py-2 text-start">{t("fee.day")}</th><th className="px-4 py-2 text-end">{t("cash.expected")}</th><th className="px-4 py-2 text-end">{t("cash.counted")}</th><th className="px-4 py-2 text-end">{t("cash.keep")}</th><th className="px-4 py-2 text-end">{t("cash.remove")}</th><th className="px-4 py-2 text-start">{t("team.closedBy")}</th></tr></thead>
            <tbody className="divide-y">
              {closings.map((x) => (
                <tr key={x.id} className="cursor-pointer hover:bg-muted" onClick={() => setDay(x.day)}>
                  <td className="px-4 py-2">{fmtDate(x.day, locale)}</td>
                  <td className="px-4 py-2 text-end tabular-nums">{eur(Number(x.expected_eur))}</td>
                  <td className="px-4 py-2 text-end tabular-nums">{eur(Number(x.counted_eur))}</td>
                  <td className="px-4 py-2 text-end tabular-nums">{eur(Number(x.float_kept_eur))}</td>
                  <td className="px-4 py-2 text-end font-semibold tabular-nums">{eur(Number(x.removed_eur))}</td>
                  <td className="px-4 py-2">{members.find((m) => m.id === x.closed_by_member)?.full_name ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
