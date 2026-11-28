import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Download, Plus } from "lucide-react";
import { downloadBlob, toCsv } from "@/lib/download";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader, StatusBadge } from "@/components/status-badge";
import { useRoleFlags } from "@/hooks/use-auth";
import { useT } from "@/lib/i18n";
import { ordersQuery } from "@/lib/queries";
import { STATUSES, fmtDate, fmtMinutes } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/orders/")({
  head: () => ({ meta: [{ title: "Bestellingen — T.C Services portal" }, { name: "description", content: "Alle bestellingen." }, { property: "og:title", content: "Bestellingen — T.C Services portal" }, { property: "og:description", content: "Alle bestellingen." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(ordersQuery()),
  component: Orders,
});

function Orders() {
  const { t, locale } = useT();
  const { isOffice } = useRoleFlags();
  const { data: orders } = useSuspenseQuery(ordersQuery());
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const list = orders.filter((o) =>
    (status === "all" || o.status === status) &&
    (!q || o.ticket_number.includes(q) || (o.clients?.full_name ?? "").toLowerCase().includes(q.toLowerCase())));
  function exportCsv() {
    const rows = [["Ticket", t("orders.orderDate"), t("orders.pickupDate"), t("orders.client"), t("orders.status"), "Min", t("order.chequesDue"), t("fee.label") + " (€)", t("fee.method"), t("order.paid")]];
    for (const o of list) rows.push([o.ticket_number, o.order_date, o.pickup_date ?? "", o.clients?.full_name ?? "", t(`status.${o.status}`), String(o.total_minutes), String(o.cheques_due), String(o.admin_fee_eur).replace(".", ","), o.payment_method ? t(o.payment_method === "cash" ? "pay.cash" : "pay.bancontact") : "", o.paid ? "✓" : ""]);
    downloadBlob(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }), `bestellingen-${new Date().toISOString().slice(0, 10)}.csv`);
  }
  return (
    <div>
      <PageHeader title={t("orders.title")}>
        <Button variant="outline" onClick={exportCsv}><Download className="size-4" />{t("orders.export")}</Button>
        {isOffice && <Button asChild><Link to="/orders/new"><Plus className="size-4" />{t("nav.newOrder")}</Link></Button>}
      </PageHeader>
      <div className="mb-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_200px]">
        <Input placeholder={t("orders.searchPlaceholder")} value={q} onChange={(e) => setQ(e.target.value)} />
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger aria-label={t("orders.status")}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("common.all")}</SelectItem>
            {STATUSES.map((s) => <SelectItem key={s} value={s}>{t(`status.${s}`)}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <Card className="divide-y overflow-hidden p-0">
        {list.length === 0 && <p className="p-6 text-sm text-muted-foreground">{t("orders.empty")}</p>}
        {list.map((o) => (
          <Link key={o.id} to="/orders/$id" params={{ id: o.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 hover:bg-muted sm:grid-cols-[110px_minmax(0,1fr)_120px_130px_auto]">
            <div className="hidden font-mono text-sm sm:block">#{o.ticket_number}</div>
            <div className="min-w-0">
              <div className="truncate font-medium">{o.clients?.full_name}</div>
              <div className="text-xs text-muted-foreground sm:hidden">#{o.ticket_number} · {fmtDate(o.order_date, locale)}</div>
              <div className="hidden text-xs text-muted-foreground sm:block">{t("orders.pickupDate")}: {fmtDate(o.pickup_date, locale)}</div>
            </div>
            <div className="hidden text-sm sm:block">{fmtDate(o.order_date, locale)}</div>
            <div className="hidden text-sm sm:block">
              <span className="font-semibold">{o.cheques_due} {t("units.short")}</span>
              <span className="text-muted-foreground"> · {fmtMinutes(o.total_minutes, t)}</span>
            </div>
            <StatusBadge status={o.status} size="lg" />
          </Link>
        ))}
      </Card>
    </div>
  );
}
