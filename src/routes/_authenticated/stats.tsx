import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/status-badge";
import { useT, type TKey } from "@/lib/i18n";
import { articlesQuery, clientsQuery, teamMembersQuery } from "@/lib/queries";
import { change, periodRange, summarize, type Period } from "@/lib/stats";
import { exactCheques, workShares } from "@/lib/cheques";
import { STATUSES, articleName, fmtDate, fmtEur, today } from "@/lib/format";

const statsQuery = (start: string, end: string) => queryOptions({
  queryKey: ["stats", start, end],
  queryFn: async () => {
    const o = await supabase.from("orders").select("id, client_id, order_date, status, total_minutes, credit_used_minutes, cheques_due, admin_fee_eur, gross_minutes, order_work(member_id, minutes), clients(region)").gte("order_date", start).lte("order_date", end).limit(10000);
    if (o.error) throw new Error(o.error.message);
    const i = await supabase.from("order_items").select("article_id, article_name, quantity, amount, unit, line_minutes, orders!inner(order_date, status)").gte("orders.order_date", start).lte("orders.order_date", end).limit(20000);
    if (i.error) throw new Error(i.error.message);
    return { orders: o.data ?? [], items: i.data ?? [] };
  },
});

export const Route = createFileRoute("/_authenticated/stats")({
  validateSearch: (s: Record<string, unknown>): { period?: Period; offset?: number } => ({
    ...(s["period"] === "week" || s["period"] === "month" || s["period"] === "year" ? { period: s["period"] } : {}),
    ...(typeof s["offset"] === "number" && Number.isFinite(s["offset"]) ? { offset: Math.min(0, Math.round(s["offset"])) } : {}),
  }),
  loaderDeps: ({ search }) => ({ period: search.period ?? "week", offset: search.offset ?? 0 }),
  loader: ({ context: { queryClient: qc }, deps }) => {
    const cur = periodRange(deps.period, today(), deps.offset);
    const prev = periodRange(deps.period, today(), deps.offset - 1);
    return Promise.all([qc.ensureQueryData(statsQuery(prev.start, cur.end)), qc.ensureQueryData(clientsQuery()), qc.ensureQueryData(teamMembersQuery()), qc.ensureQueryData(articlesQuery())]);
  },
  head: () => ({ meta: [{ title: "Statistieken — T.C Services portal" }, { name: "description", content: "Klanten, bestellingen en cheques per week, maand en jaar." }, { property: "og:title", content: "Statistieken — T.C Services portal" }, { property: "og:description", content: "Klanten, bestellingen en cheques per periode." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: Stats,
  errorComponent: ({ error }: ErrorComponentProps) => <p className="text-destructive">{error instanceof Error ? error.message : "Error"}</p>,
  notFoundComponent: () => <p className="text-muted-foreground">404</p>,
});

function Stats() {
  const { t, locale, lang } = useT();
  const navigate = Route.useNavigate();
  const { period, offset } = Route.useLoaderDeps();
  const cur = periodRange(period, today(), offset);
  const prev = periodRange(period, today(), offset - 1);
  const { data } = useSuspenseQuery(statsQuery(prev.start, cur.end));
  const { data: clients } = useSuspenseQuery(clientsQuery());
  const { data: members } = useSuspenseQuery(teamMembersQuery());
  const { data: articles } = useSuspenseQuery(articlesQuery());

  const a = summarize(data.orders, cur.start, cur.end);
  const b = summarize(data.orders, prev.start, prev.end);
  const newClients = (r: { start: string; end: string }) => clients.filter((c) => { const d = c.created_at.slice(0, 10); return d >= r.start && d <= r.end; }).length;
  const nA = newClients(cur), nB = newClients(prev);
  const curOrders = data.orders.filter((o) => o.order_date >= cur.start && o.order_date <= cur.end && o.status !== "cancelled");
  const curItems = data.items.filter((i) => i.orders && i.orders.order_date >= cur.start && i.orders.order_date <= cur.end && i.orders.status !== "cancelled");

  // per day / per month bars
  const buckets = new Map<string, number>();
  const keyOf = (d: string) => (period === "year" ? d.slice(0, 7) : d);
  if (period === "year") for (let m = 1; m <= 12; m++) buckets.set(`${cur.start.slice(0, 4)}-${String(m).padStart(2, "0")}`, 0);
  else { const d = new Date(`${cur.start}T12:00:00`); while (true) { const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; if (k > cur.end) break; buckets.set(k, 0); d.setDate(d.getDate() + 1); } }
  for (const o of curOrders) buckets.set(keyOf(o.order_date), (buckets.get(keyOf(o.order_date)) ?? 0) + o.cheques_due);
  const maxBar = Math.max(1, ...buckets.values());

  const top = new Map<string, { name: string; minutes: number; count: number }>();
  for (const i of curItems) {
    const art = articles.find((x) => x.id === i.article_id);
    const key = i.article_id ?? i.article_name;
    const e = top.get(key) ?? { name: art ? articleName(art, lang) : i.article_name, minutes: 0, count: 0 };
    e.minutes += i.line_minutes; e.count += i.unit === "piece" ? i.quantity : Number(i.amount ?? i.quantity);
    top.set(key, e);
  }
  const topList = [...top.values()].sort((x, y) => y.minutes - x.minutes).slice(0, 8);

  const group = (fn: (o: (typeof curOrders)[number]) => string) => {
    const m = new Map<string, { orders: number; cheques: number }>();
    for (const o of curOrders) { const k = fn(o); const e = m.get(k) ?? { orders: 0, cheques: 0 }; e.orders++; e.cheques += o.cheques_due; m.set(k, e); }
    return [...m.entries()].sort((x, y) => y[1].cheques - x[1].cheques);
  };
  const teamMap = new Map<string, { orders: number; minutes: number }>();
  for (const o of curOrders) {
    const shares = o.order_work.length > 0 ? workShares(o.gross_minutes, o.order_work).map((w) => [members.find((m) => m.id === w.member_id)?.full_name ?? "—", w.share] as const) : [[t("stats.unassigned"), o.gross_minutes] as const];
    for (const [k, min] of shares) { const e = teamMap.get(k) ?? { orders: 0, minutes: 0 }; e.orders++; e.minutes += min; teamMap.set(k, e); }
  }
  const byTeam = [...teamMap.entries()].sort((x, y) => y[1].minutes - x[1].minutes).map(([k, v]) => [k, { orders: v.orders, cheques: exactCheques(v.minutes) }] as [string, { orders: number; cheques: number }]);
  const byRegion = group((o) => t(o.clients?.region === "brussels" ? "region.brussels" : "region.flanders"));
  const byStatus = STATUSES.map((s) => [t(`status.${s}`), data.orders.filter((o) => o.status === s && o.order_date >= cur.start && o.order_date <= cur.end).length] as const);

  const Kpi = ({ label, value, now, before }: { label: TKey; value: string; now: number; before: number }) => {
    const c = change(now, before);
    return (
      <div className="rounded-xl border bg-card p-4">
        <div className="text-xs uppercase tracking-wide text-muted-foreground">{t(label)}</div>
        <div className="font-display text-3xl font-bold tabular-nums">{value}</div>
        <div className={`text-xs ${c === null ? "text-muted-foreground" : c >= 0 ? "text-success" : "text-destructive"}`}>{c === null ? "—" : `${c > 0 ? "+" : ""}${c}%`} {t("stats.vsPrev")}</div>
      </div>
    );
  };
  const Table = ({ title, rows }: { title: TKey; rows: [string, { orders: number; cheques: number }][] }) => (
    <Card>
      <CardHeader><CardTitle className="text-lg">{t(title)}</CardTitle></CardHeader>
      <CardContent className="divide-y p-0">
        {rows.length === 0 && <p className="px-6 pb-4 text-sm text-muted-foreground">—</p>}
        {rows.map(([k, v]) => <div key={k} className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3 px-6 py-2 text-sm"><span className="truncate">{k}</span><span className="text-muted-foreground tabular-nums">{v.orders} {t("stats.orders").toLowerCase()}</span><span className="font-semibold tabular-nums">{v.cheques}</span></div>)}
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t("stats.title")} />
      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={period} onValueChange={(v) => navigate({ search: { period: v as Period, offset: 0 } })}>
          <TabsList>{(["week", "month", "year"] as const).map((p) => <TabsTrigger key={p} value={p}>{t(`stats.${p}`)}</TabsTrigger>)}</TabsList>
        </Tabs>
        <div className="flex items-center gap-1">
          <Button size="icon" variant="outline" aria-label="previous" onClick={() => navigate({ search: { period, offset: offset - 1 } })}><ChevronLeft className="size-4 rtl:rotate-180" /></Button>
          <span className="min-w-44 text-center text-sm font-medium">{fmtDate(cur.start, locale)} – {fmtDate(cur.end, locale)}</span>
          <Button size="icon" variant="outline" aria-label="next" disabled={offset >= 0} onClick={() => navigate({ search: { period, offset: offset + 1 } })}><ChevronRight className="size-4 rtl:rotate-180" /></Button>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="stats.clients" value={String(a.clients)} now={a.clients} before={b.clients} />
        <Kpi label="stats.newClients" value={String(nA)} now={nA} before={nB} />
        <Kpi label="stats.orders" value={String(a.orders)} now={a.orders} before={b.orders} />
        <Kpi label="stats.cheques" value={String(a.cheques)} now={a.cheques} before={b.cheques} />
        <Kpi label="stats.hours" value={(a.minutes / 60).toLocaleString(locale, { maximumFractionDigits: 1 })} now={a.minutes} before={b.minutes} />
        <Kpi label="stats.fees" value={fmtEur(a.fees, locale)} now={a.fees} before={b.fees} />
        <Kpi label="stats.avgCheques" value={a.avgCheques.toLocaleString(locale)} now={a.avgCheques} before={b.avgCheques} />
        <Kpi label="stats.returning" value={String(a.returning)} now={a.returning} before={b.returning} />
      </div>
      <Card>
        <CardHeader><CardTitle className="text-lg">{t("stats.cheques")} · {t("stats.perDay")}</CardTitle></CardHeader>
        <CardContent>
          <div className="flex h-44 items-end gap-1" dir="ltr">
            {[...buckets.entries()].map(([k, v]) => (
              <div key={k} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`${k}: ${v}`}>
                <div className="rounded-t bg-primary" style={{ height: `${(v / maxBar) * 100}%`, minHeight: v ? 4 : 0 }} />
                <div className="mt-1 truncate text-center text-[10px] text-muted-foreground">{period === "year" ? k.slice(5) : k.slice(8)}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-lg">{t("stats.topArticles")}</CardTitle></CardHeader>
          <CardContent className="divide-y p-0">
            {topList.length === 0 && <p className="px-6 pb-4 text-sm text-muted-foreground">—</p>}
            {topList.map((x) => <div key={x.name} className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3 px-6 py-2 text-sm"><span className="truncate">{x.name}</span><span className="text-muted-foreground tabular-nums">{x.count.toLocaleString(locale)}</span><span className="font-semibold tabular-nums">{x.minutes} {t("units.min")}</span></div>)}
          </CardContent>
        </Card>
        <Table title="stats.byTeam" rows={byTeam} />
        <Table title="stats.byRegion" rows={byRegion} />
        <Card>
          <CardHeader><CardTitle className="text-lg">{t("stats.byStatus")}</CardTitle></CardHeader>
          <CardContent className="divide-y p-0">
            {byStatus.map(([k, v]) => <div key={k} className="flex justify-between px-6 py-2 text-sm"><span>{k}</span><span className="font-semibold tabular-nums">{v}</span></div>)}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
