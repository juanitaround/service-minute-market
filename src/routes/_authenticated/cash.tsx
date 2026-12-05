import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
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
import { CASH_UNITS, cashClosing, countCash, feesOnDay, feesOutstanding } from "@/lib/cheques";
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
  const { data: members } = useSuspenseQuery(teamMembersQuery());
  const floatTarget = Number(settings.cash_float_eur);
  const [day, setDay] = useState(today());
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [counted, setCounted] = useState("");
  const [keep, setKeep] = useState(String(floatTarget));
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [member, setMember] = useState("");

  const num = (v: string) => Math.max(0, Number(v.replace(",", ".")) || 0);
  const existing = closings.find((c) => c.day === day);
  const previous = closings.find((c) => c.day < day);
  const opening = previous ? Number(previous.float_kept_eur) : 0;
  const paid = feesOnDay(orders, day);
  const payments = orders.filter((o) => !!o.payment_method && o.fee_paid_on === day && o.status !== "cancelled");
  const outstanding = feesOutstanding(orders);
  const cashIn = paid.cash;
  const countedNum = counted.trim() === "" ? undefined : num(counted);
  const c = cashClosing(opening, cashIn, keep.trim() === "" ? floatTarget : num(keep), countedNum);
  const eur = (n: number) => fmtEur(n, locale);

  function setCount(unit: number, value: string) {
    const next = { ...counts, [String(unit)]: Math.max(0, Math.floor(Number(value) || 0)) };
    setCounts(next);
    setCounted(String(countCash(next)));
  }
  function clearCount() { setCounts({}); setCounted(""); }

  async function close() {
    if (!member) { toast.error(t("team.pickMember")); return; }
    setBusy(true);
    const { data: u } = await supabase.auth.getUser();
    const row = {
      day, opening_float_eur: opening, cash_in_eur: cashIn, expected_eur: c.expected, counted_eur: countedNum ?? c.expected,
      float_kept_eur: c.keep, removed_eur: c.remove, notes: notes || null, closed_by: u.user?.id ?? null, closed_by_member: member,
      counts, bancontact_eur: paid.bancontact, total_fees_eur: paid.total,
    };
    const r = existing ? await supabase.from("cash_closings").update(row).eq("id", existing.id) : await supabase.from("cash_closings").insert(row);
    setBusy(false);
    if (r.error) { toast.error(t("common.error"), { description: r.error.message }); return; }
    toast.success(t("cash.closed"));
    clearCount(); setNotes("");
    qc.invalidateQueries({ queryKey: ["cash-closings"] });
  }

  const Box = ({ label, v, strong }: { label: string; v: number; strong?: boolean }) => (
    <div className={`rounded-xl border p-4 ${strong ? "bg-sidebar text-sidebar-foreground" : "bg-card"}`}>
      <div className="text-xs uppercase tracking-wide opacity-70">{label}</div>
      <div className={`font-display text-3xl font-bold tabular-nums ${strong ? "text-sidebar-primary" : ""}`}>{eur(v)}</div>
    </div>
  );
  const unitLabel = (u: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", maximumFractionDigits: u >= 100 ? 0 : 2 }).format(u / 100);
  const CountGroup = ({ title, units }: { title: string; units: readonly number[] }) => (
    <div className="space-y-2">
      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {units.map((u) => (
          <label key={u} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-lg border bg-card p-2">
            <span className="w-16 text-sm font-semibold tabular-nums">{unitLabel(u)}</span>
            <Input type="number" min={0} step={1} inputMode="numeric" aria-label={unitLabel(u)} className="h-11 text-center text-base" placeholder="0" value={counts[String(u)] || ""} onChange={(e) => setCount(u, e.target.value)} />
          </label>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t("cash.title")} />
      <p className="-mt-4 text-muted-foreground">{t("cash.hint")}</p>
      <div className="max-w-xs space-y-1.5"><Label htmlFor="day">{t("fee.day")}</Label><Input id="day" type="date" value={day} onChange={(e) => setDay(e.target.value)} /></div>

      <Card>
        <CardHeader><CardTitle className="text-lg">{t("cash.howPaid")}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="how-paid">
            <Box label={t("pay.bancontact")} v={paid.bancontact} />
            <Box label={t("pay.cash")} v={paid.cash} />
            <Box label={t("cash.made")} v={paid.total} strong />
            <Box label={t("pay.outstanding")} v={outstanding} />
          </div>
          <div>
            <div className="mb-1 text-sm font-semibold">{t("cash.payments")}</div>
            <div className="divide-y rounded-lg border">
              {payments.length === 0 && <p className="p-3 text-sm text-muted-foreground">{t("cash.noPayments")}</p>}
              {payments.map((o) => (
                <Link key={o.id} to="/orders/$id" params={{ id: o.id }} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 px-3 py-2 text-sm hover:bg-muted">
                  <span className="truncate">#{o.ticket_number} · {o.clients?.full_name}</span>
                  <span className="text-muted-foreground">{t(o.payment_method === "cash" ? "pay.cash" : "pay.bancontact")}</span>
                  <span className="font-semibold tabular-nums">{eur(Number(o.admin_fee_eur))}</span>
                </Link>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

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
          <CardContent className="space-y-5 pt-6">
            <div className="grid gap-3 sm:grid-cols-3">
              <Box label={t("cash.opening")} v={opening} />
              <Box label={t("cash.cashIn")} v={cashIn} />
              <Box label={t("cash.expected")} v={c.expected} />
            </div>
            <div className="space-y-3 rounded-xl border p-3">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                <div className="font-semibold">{t("cash.count")}</div>
                <Button type="button" variant="ghost" size="sm" onClick={clearCount}>{t("cash.clear")}</Button>
              </div>
              <CountGroup title={t("cash.notes")} units={CASH_UNITS.filter((u) => u >= 500)} />
              <CountGroup title={t("cash.coins")} units={CASH_UNITS.filter((u) => u < 500)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label htmlFor="counted">{t("cash.counted")}</Label><Input id="counted" type="number" min={0} step="0.01" inputMode="decimal" placeholder={String(c.expected)} value={counted} onChange={(e) => { setCounted(e.target.value); setCounts({}); }} className="h-12 text-lg" /></div>
              <div className="space-y-1.5"><Label htmlFor="keep">{t("cash.keepInput")}</Label><Input id="keep" type="number" min={0} step="0.01" inputMode="decimal" placeholder={String(floatTarget)} value={keep} onChange={(e) => setKeep(e.target.value)} className="h-12 text-lg" /></div>
            </div>
            {countedNum !== undefined && c.difference !== 0 && (
              <p className={`font-semibold ${c.difference < 0 ? "text-destructive" : "text-success"}`}>{t("cash.difference")}: {c.difference > 0 ? "+" : ""}{eur(c.difference)}</p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <Box label={t("cash.keep")} v={c.keep} />
              <Box label={t("cash.remove")} v={c.remove} strong />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t("team.closedBy")}</Label>
                <Select value={member} onValueChange={setMember}>
                  <SelectTrigger aria-label={t("team.closedBy")} className="h-12"><SelectValue placeholder={t("team.pickMember")} /></SelectTrigger>
                  <SelectContent>{members.filter((m) => m.active).map((m) => <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label htmlFor="cnotes">{t("common.notes")}</Label><Textarea id="cnotes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
            </div>
            <Button className="h-12 w-full text-base" onClick={close} disabled={busy}>{t("cash.close")}</Button>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader><CardTitle className="text-lg">{t("cash.history")}</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="bg-muted text-muted-foreground"><tr><th className="px-4 py-2 text-start">{t("fee.day")}</th><th className="px-4 py-2 text-end">{t("pay.bancontact")}</th><th className="px-4 py-2 text-end">{t("cash.expected")}</th><th className="px-4 py-2 text-end">{t("cash.counted")}</th><th className="px-4 py-2 text-end">{t("cash.keep")}</th><th className="px-4 py-2 text-end">{t("cash.remove")}</th><th className="px-4 py-2 text-start">{t("team.closedBy")}</th></tr></thead>
            <tbody className="divide-y">
              {closings.map((x) => (
                <tr key={x.id} className="cursor-pointer hover:bg-muted" onClick={() => setDay(x.day)}>
                  <td className="px-4 py-2">{fmtDate(x.day, locale)}</td>
                  <td className="px-4 py-2 text-end tabular-nums">{eur(Number(x.bancontact_eur))}</td>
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
