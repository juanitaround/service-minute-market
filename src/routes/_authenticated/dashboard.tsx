import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, StatusBadge } from "@/components/status-badge";
import { useT } from "@/lib/i18n";
import { ordersQuery } from "@/lib/queries";
import { fmtDate, fmtMinutes, today } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Overzicht — T.C Services portal" }, { name: "description", content: "Overzicht van bestellingen." }, { property: "og:title", content: "Overzicht — T.C Services portal" }, { property: "og:description", content: "Overzicht van bestellingen." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(ordersQuery()),
  component: Dashboard,
});

function Dashboard() {
  const { t, locale } = useT();
  const { data: orders } = useSuspenseQuery(ordersQuery());
  const d = today();
  const stats = [
    { label: t("dash.today"), value: orders.filter((o) => o.order_date === d).length },
    { label: t("dash.inProgress"), value: orders.filter((o) => o.status === "received" || o.status === "in_progress").length },
    { label: t("dash.ready"), value: orders.filter((o) => o.status === "ready").length },
    { label: t("dash.unpaid"), value: orders.filter((o) => !o.paid && o.status !== "cancelled").reduce((s, o) => s + o.cheques_due, 0) },
  ];
  const pickup = orders.filter((o) => o.pickup_date === d && o.status !== "delivered" && o.status !== "cancelled");
  return (
    <div>
      <PageHeader title={t("dash.title")} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s, i) => (
          <Card key={s.label} className={i === 3 ? "bg-sidebar text-sidebar-foreground" : ""}>
            <CardContent className="pt-6">
              <div className={i === 3 ? "text-sm text-sidebar-foreground/70" : "text-sm text-muted-foreground"}>{s.label}</div>
              <div className={i === 3 ? "font-display text-4xl font-bold text-sidebar-primary" : "font-display text-4xl font-bold"}>{s.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <OrderList title={t("dash.pickupToday")} orders={pickup} />
        <OrderList title={t("dash.recent")} orders={orders.slice(0, 8)} />
      </div>
    </div>
  );

  function OrderList({ title, orders: list }: { title: string; orders: typeof orders }) {
    return (
      <Card>
        <CardHeader><CardTitle className="text-lg">{title}</CardTitle></CardHeader>
        <CardContent className="space-y-1">
          {list.length === 0 && <p className="text-sm text-muted-foreground">{t("common.none")}</p>}
          {list.map((o) => (
            <Link key={o.id} to="/orders/$id" params={{ id: o.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg p-2 hover:bg-muted">
              <div className="min-w-0">
                <div className="truncate font-medium">{o.clients?.full_name}</div>
                <div className="text-xs text-muted-foreground">#{o.ticket_number} · {fmtDate(o.order_date, locale)} · {fmtMinutes(o.total_minutes, t)}</div>
              </div>
              <StatusBadge status={o.status} size="lg" />
            </Link>
          ))}
        </CardContent>
      </Card>
    );
  }
}
