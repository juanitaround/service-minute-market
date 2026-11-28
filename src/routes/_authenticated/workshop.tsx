import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader, StatusBadge } from "@/components/status-badge";
import { useT } from "@/lib/i18n";
import { ordersQuery, teamMembersQuery } from "@/lib/queries";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fmtDate, fmtMinutes } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/workshop")({
  head: () => ({ meta: [{ title: "Atelier — T.C Services portal" }, { name: "description", content: "Atelier" }, { property: "og:title", content: "Atelier — T.C Services portal" }, { property: "og:description", content: "Atelier" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context: { queryClient: qc } }) => Promise.all([qc.ensureQueryData(ordersQuery()), qc.ensureQueryData(teamMembersQuery())]),
  component: Workshop,
});

function Workshop() {
  const { t, locale } = useT();
  const qc = useQueryClient();
  const { data: orders } = useSuspenseQuery(ordersQuery());
  const { data: members } = useSuspenseQuery(teamMembersQuery());
  const todo = orders
    .filter((o) => o.status === "received" || o.status === "in_progress")
    .sort((a, b) => (a.pickup_date ?? "9999").localeCompare(b.pickup_date ?? "9999"));

  async function setStatus(id: string, status: "in_progress" | "ready", worked_by?: string | null) {
    const r = await supabase.from("orders").update(worked_by === undefined ? { status } : { status, worked_by }).eq("id", id);
    if (r.error) { toast.error(t("common.error")); return; }
    toast.success(t(`status.${status}`));
    qc.invalidateQueries({ queryKey: ["orders"] });
    qc.invalidateQueries({ queryKey: ["order", id] });
  }

  return (
    <div>
      <PageHeader title={t("workshop.title")} />
      <p className="-mt-4 mb-6 text-muted-foreground">{t("workshop.hint")}</p>
      {todo.length === 0 && <Card><CardContent className="pt-6 text-muted-foreground">{t("workshop.empty")}</CardContent></Card>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {todo.map((o) => (
          <Card key={o.id}>
            <CardContent className="space-y-3 pt-6">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <Link to="/orders/$id" params={{ id: o.id }} className="min-w-0">
                  <div className="font-display text-2xl font-bold">#{o.ticket_number}</div>
                  <div className="truncate text-sm">{o.clients?.full_name}</div>
                </Link>
                <StatusBadge status={o.status} size="lg" />
              </div>
              <div className="text-sm text-muted-foreground">{t("orders.pickupDate")}: {fmtDate(o.pickup_date, locale)} · {fmtMinutes(o.total_minutes, t)}</div>
              <Select value={o.worked_by ?? "none"} onValueChange={(v) => setStatus(o.id, "in_progress", v === "none" ? null : v)}>
                <SelectTrigger aria-label={t("team.workedBy")}><SelectValue placeholder={t("team.pickMember")} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t("team.pickMember")}</SelectItem>
                  {members.filter((m) => m.active).map((m) => <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>)}
                </SelectContent>
              </Select>
              {o.status === "received"
                ? <Button className="h-12 w-full" variant="secondary" onClick={() => setStatus(o.id, "in_progress")}>{t("workshop.start")}</Button>
                : <Button className="h-12 w-full" onClick={() => setStatus(o.id, "ready")}>{t("workshop.done")}</Button>}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
