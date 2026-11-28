import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/status-badge";
import { useT } from "@/lib/i18n";
import { ordersQuery } from "@/lib/queries";
import { feesByMethod } from "@/lib/cheques";
import { fmtDate, fmtEur, today } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/fees")({
  head: () => ({ meta: [{ title: "Administratiekosten — T.C Services portal" }, { name: "description", content: "Administratiekosten per dag en betaalmethode." }, { property: "og:title", content: "Administratiekosten — T.C Services portal" }, { property: "og:description", content: "Administratiekosten per dag en betaalmethode." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(ordersQuery()),
  component: Fees,
});

function Fees() {
  const { t, locale } = useT();
  const { data: orders } = useSuspenseQuery(ordersQuery());
  const [day, setDay] = useState(today());
  const ofDay = orders.filter((o) => o.order_date === day && o.status !== "cancelled");
  const sum = feesByMethod(ofDay);
  const days: string[] = [];
  for (let i = 0; i < 30; i++) { const d = new Date(`${today()}T12:00:00`); d.setDate(d.getDate() - i); days.push(d.toISOString().slice(0, 10)); }
  const Box = ({ label, v, strong }: { label: string; v: number; strong?: boolean }) => (
    <div className={`rounded-xl border p-4 ${strong ? "bg-sidebar text-sidebar-foreground" : "bg-card"}`}>
      <div className="text-xs uppercase tracking-wide opacity-70">{label}</div>
      <div className={`font-display text-3xl font-bold ${strong ? "text-sidebar-primary" : ""}`}>{fmtEur(v, locale)}</div>
    </div>
  );
  return (
    <div className="space-y-6">
      <PageHeader title={t("fee.title")} />
      <div className="max-w-xs space-y-1.5"><Label htmlFor="day">{t("fee.day")}</Label><Input id="day" type="date" value={day} onChange={(e) => setDay(e.target.value)} /></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Box label={t("pay.bancontact")} v={sum.bancontact} />
        <Box label={t("pay.cash")} v={sum.cash} />
        <Box label={t("pay.none")} v={sum.none} />
        <Box label={`${t("fee.expected")} · ${t("fee.total")}`} v={sum.total} strong />
      </div>
      <Card>
        <CardHeader><CardTitle className="text-lg">{t("fee.ordersOfDay")}</CardTitle></CardHeader>
        <CardContent className="divide-y p-0">
          {ofDay.length === 0 && <p className="p-6 text-sm text-muted-foreground">{t("orders.empty")}</p>}
          {ofDay.map((o) => (
            <Link key={o.id} to="/orders/$id" params={{ id: o.id }} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 px-6 py-3 text-sm hover:bg-muted">
              <span className="truncate">#{o.ticket_number} · {o.clients?.full_name}</span>
              <span className="text-muted-foreground">{o.payment_method ? t(o.payment_method === "cash" ? "pay.cash" : "pay.bancontact") : t("pay.none")}</span>
              <span className="font-semibold tabular-nums">{fmtEur(Number(o.admin_fee_eur), locale)}</span>
            </Link>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-lg">{t("fee.last30")}</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="bg-muted text-muted-foreground"><tr><th className="px-4 py-2 text-start">{t("fee.day")}</th><th className="px-4 py-2 text-end">{t("pay.bancontact")}</th><th className="px-4 py-2 text-end">{t("pay.cash")}</th><th className="px-4 py-2 text-end">{t("pay.none")}</th><th className="px-4 py-2 text-end">{t("fee.total")}</th></tr></thead>
            <tbody className="divide-y">
              {days.map((d) => {
                const s = feesByMethod(orders.filter((o) => o.order_date === d));
                if (s.total === 0) return null;
                return (
                  <tr key={d} className="cursor-pointer hover:bg-muted" onClick={() => setDay(d)}>
                    <td className="px-4 py-2">{fmtDate(d, locale)}</td>
                    <td className="px-4 py-2 text-end tabular-nums">{fmtEur(s.bancontact, locale)}</td>
                    <td className="px-4 py-2 text-end tabular-nums">{fmtEur(s.cash, locale)}</td>
                    <td className="px-4 py-2 text-end tabular-nums">{fmtEur(s.none, locale)}</td>
                    <td className="px-4 py-2 text-end font-semibold tabular-nums">{fmtEur(s.total, locale)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
