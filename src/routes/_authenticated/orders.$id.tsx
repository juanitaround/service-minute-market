import { createFileRoute, Link, notFound, useNavigate, type ErrorComponentProps } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Check, ListChecks, MessageSquare, Pencil, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { OrderForm } from "@/components/order-form";
import { SendMessageDialog } from "@/components/send-message-dialog";
import { PageHeader, STATUS_STYLES } from "@/components/status-badge";
import { cn } from "@/lib/utils";
import { useRoleFlags } from "@/hooks/use-auth";
import { useT } from "@/lib/i18n";
import { articlesQuery, categoriesQuery, settingsQuery, clientsQuery, creditsQuery, orderQuery, promotionsQuery, ratesQuery, teamMembersQuery } from "@/lib/queries";
import { euroValue, exactCheques, rateOn } from "@/lib/cheques";
import { STATUSES, fmtDate, fmtEur, fmtMinutes, type OrderStatus } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/orders/$id")({
  head: () => ({ meta: [{ title: "Bestelling — T.C Services portal" }, { name: "description", content: "Bestelling bekijken en bewerken." }, { property: "og:title", content: "Bestelling — T.C Services portal" }, { property: "og:description", content: "Bestelling bekijken en bewerken." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: async ({ context: { queryClient: qc }, params }) => {
    const [d] = await Promise.all([qc.ensureQueryData(orderQuery(params.id)), qc.ensureQueryData(ratesQuery()), qc.ensureQueryData(promotionsQuery()), qc.ensureQueryData(clientsQuery()), qc.ensureQueryData(articlesQuery()), qc.ensureQueryData(creditsQuery()), qc.ensureQueryData(categoriesQuery()), qc.ensureQueryData(settingsQuery()), qc.ensureQueryData(teamMembersQuery())]);
    if (!d.order) throw notFound();
  },
  component: OrderPage,
  errorComponent: ({ error }: ErrorComponentProps) => <p className="text-destructive">{error instanceof Error ? error.message : "Error"}</p>,
  notFoundComponent: () => <p className="text-muted-foreground">404</p>,
});

function OrderPage() {
  const { id } = Route.useParams();
  const { t, locale } = useT();
  const { isOffice, isAdmin } = useRoleFlags();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data } = useSuspenseQuery(orderQuery(id));
  const { data: rates } = useSuspenseQuery(ratesQuery());
  const { data: promos } = useSuspenseQuery(promotionsQuery());
  const { data: members } = useSuspenseQuery(teamMembersQuery());
  const order = data.order!;
  const client = order.clients;
  const [editing, setEditing] = useState(false);
  const [msgOpen, setMsgOpen] = useState(false);
  const [received, setReceived] = useState(String(order.cheques_received));
  useEffect(() => setReceived(String(order.cheques_received)), [order.cheques_received]);

  const rate = rateOn(rates, order.order_date);
  const promo = promos.find((p) => p.id === order.promotion_id);
  const due = order.cheques_due;

  async function patch(p: { status?: OrderStatus; paid?: boolean; cheques_received?: number; payment_method?: string | null; worked_by?: string | null }) {
    const r = await supabase.from("orders").update(p).eq("id", id);
    if (r.error) { toast.error(t("common.error"), { description: r.error.message }); return; }
    toast.success(t("order.updated"));
    await qc.invalidateQueries({ queryKey: ["order", id] });
    qc.invalidateQueries({ queryKey: ["orders"] });
    qc.invalidateQueries({ queryKey: ["credits"] });
  }
  async function remove() {
    if (!window.confirm(t("common.confirmDelete"))) return;
    const r = await supabase.from("orders").delete().eq("id", id);
    if (r.error) { toast.error(t("common.error"), { description: r.error.message }); return; }
    toast.success(t("common.deleted"));
    qc.invalidateQueries({ queryKey: ["orders"] });
    navigate({ to: "/orders" });
  }

  if (editing) {
    return (
      <div>
        <PageHeader title={`${t("order.edit")} #${order.ticket_number}`} />
        <OrderForm order={order} items={data.items} onDone={() => setEditing(false)} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title={`#${order.ticket_number}`}>
        {isOffice && <Button variant="outline" onClick={() => setEditing(true)}><Pencil className="size-4" />{t("common.edit")}</Button>}
        <Button variant="outline" asChild><Link to="/ticket/$id" params={{ id }} search={{ type: "intake" }}><Printer className="size-4" />{t("ticket.intake")}</Link></Button>
        <Button variant="outline" asChild><Link to="/ticket/$id" params={{ id }} search={{ type: "receipt" }}><Printer className="size-4" />{t("ticket.receipt")}</Link></Button>
        {isOffice && client && <Button onClick={() => setMsgOpen(true)}><MessageSquare className="size-4" />{t("order.sendMessage")}</Button>}
      </PageHeader>

      <div data-testid="order-status" className={cn("mb-6 rounded-2xl p-5 md:p-6", STATUS_STYLES[order.status])}>
        <div className="text-xs font-semibold uppercase tracking-widest opacity-80">{t("order.statusNow")}</div>
        <div className="font-display text-4xl font-bold md:text-5xl">{t(`status.${order.status}`)}</div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {STATUSES.map((s) => (
            <Button key={s} type="button" variant={order.status === s ? "default" : "outline"} className={order.status === s ? "h-11" : "h-11 bg-background/80"} onClick={() => order.status !== s && patch({ status: s })}>
              {order.status === s && <Check className="size-4" />}{t(`status.${s}`)}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardContent className="grid gap-4 pt-6 sm:grid-cols-2">
              <Info label={t("orders.client")} value={client?.full_name ?? "—"} sub={[client?.phone, client?.email].filter(Boolean).join(" · ")} />
              <div className="space-y-1.5">
                <Label>{t("team.workedBy")}</Label>
                <Select value={order.worked_by ?? "none"} onValueChange={(v) => patch({ worked_by: v === "none" ? null : v })}>
                  <SelectTrigger aria-label={t("team.workedBy")}><SelectValue placeholder={t("team.pickMember")} /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t("stats.unassigned")}</SelectItem>
                    {members.filter((m) => m.active || m.id === order.worked_by).map((m) => <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <Info label={t("team.takenBy")} value={members.find((m) => m.id === order.taken_by)?.full_name ?? "—"} />
              <Info label={t("orders.orderDate")} value={fmtDate(order.order_date, locale)} />
              <Info label={t("orders.pickupDate")} value={fmtDate(order.pickup_date, locale)} />
              <Info label={t("order.voucherType")} value={t(order.voucher_type === "paper" ? "voucher.paper" : "voucher.electronic")} />
              <Info label={t("order.promotion")} value={promo ? promo.name : t("order.noPromotion")} />
              {order.notes && <div className="sm:col-span-2"><Info label={t("common.notes")} value={order.notes} /></div>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0"><CardTitle className="text-lg">{t("order.items")}</CardTitle>{isOffice && <Button size="sm" onClick={() => setEditing(true)}><ListChecks className="size-4" />{t("order.countItems")}</Button>}</CardHeader>
            <CardContent className="divide-y p-0">
              {data.items.length === 0 && <p className="px-6 pb-4 text-sm text-muted-foreground">{t("order.noItemsYet")} {t("order.itemsLater")}</p>}
              {data.items.map((i) => (
                <div key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 px-6 py-3">
                  <div className="min-w-0"><div className="truncate font-medium">{i.unit !== "piece" ? `${Number(i.amount ?? i.quantity)} ${t(i.unit === "kg" ? "unit.kg" : "unit.m2")}` : i.quantity} × {i.article_name}</div><div className="text-xs text-muted-foreground">{i.minutes_per_unit} {t("units.min")}{i.unit !== "piece" ? ` / ${t(i.unit === "kg" ? "unit.kg" : "unit.m2")}` : ""}</div></div>
                  <div className="tabular-nums">{fmtMinutes(i.line_minutes, t)}</div>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-lg">{t("order.messages")}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {data.logs.length === 0 && <p className="text-sm text-muted-foreground">{t("msg.empty")}</p>}
              {data.logs.map((l) => (
                <div key={l.id} className="rounded-lg bg-muted p-3 text-sm">
                  <div className="mb-1 text-xs text-muted-foreground">{new Date(l.sent_at).toLocaleString(locale)} · {l.channel} · {l.recipient}</div>
                  <div className="whitespace-pre-wrap">{l.body}</div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardContent className="space-y-3 pt-6">
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">{t("order.gross")}</span><span>{fmtMinutes(order.gross_minutes, t)}</span></div>
              {order.discount_minutes > 0 && <div className="flex justify-between text-sm"><span className="text-muted-foreground">{t("order.discount")}</span><span>− {fmtMinutes(order.discount_minutes, t)}</span></div>}
              {order.credit_used_minutes > 0 && <div className="flex justify-between text-sm"><span className="text-muted-foreground">{t("credit.used")}</span><span>− {fmtMinutes(order.credit_used_minutes, t)}</span></div>}
              <div className="flex justify-between font-semibold"><span>{t("order.netTotal")}</span><span>{fmtMinutes(order.total_minutes - order.credit_used_minutes, t)}</span></div>
              <div className="rounded-lg bg-sidebar p-4 text-sidebar-foreground">
                <div className="text-xs uppercase tracking-wide text-sidebar-foreground/60">{t("order.chequesDue")}</div>
                <div className="font-display text-4xl font-bold text-sidebar-primary">{due}</div>
                <div className="text-sm">{due === 1 ? t("units.cheque") : t("units.cheques")} · {t("order.chequesExact")} {exactCheques(order.total_minutes - order.credit_used_minutes).toLocaleString(locale)}</div>
              </div>
              {order.credit_added_minutes > 0 && <div className="flex justify-between text-sm"><span className="text-muted-foreground">{t("credit.added")}</span><span>+ {fmtMinutes(order.credit_added_minutes, t)}</span></div>}
              {rate && <div className="flex justify-between text-sm"><span className="text-muted-foreground">{t("order.euroValue")}</span><span>{fmtEur(euroValue(due * 60, rate), locale)}</span></div>}
            </CardContent>
          </Card>
          {isOffice && (
            <Card>
              <CardHeader><CardTitle className="text-lg">{t("order.payment")}</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="rc">{t("order.chequesReceived")}</Label>
                  <div className="flex gap-2">
                    <Input id="rc" type="number" min={0} step="1" value={received} onChange={(e) => setReceived(e.target.value)} />
                    <Button variant="secondary" onClick={() => patch({ cheques_received: Number(received) || 0, paid: (Number(received) || 0) >= due })}>{t("common.save")}</Button>
                  </div>
                </div>
                <div className="rounded-lg border p-3 space-y-2">
                  <div className="flex justify-between text-sm"><span className="text-muted-foreground">{t("fee.label")}</span><span className="font-semibold">{fmtEur(Number(order.admin_fee_eur), locale)}</span></div>
                  <div className="grid grid-cols-2 gap-2">
                    {(["bancontact", "cash"] as const).map((m) => (
                      <Button key={m} type="button" variant={order.payment_method === m ? "default" : "outline"} onClick={() => patch({ payment_method: order.payment_method === m ? null : m })}>{t(`pay.${m}`)}</Button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="paid">{order.paid ? t("order.paid") : t("order.unpaid")}</Label>
                  <Switch id="paid" checked={order.paid} onCheckedChange={(v) => patch({ paid: v })} />
                </div>
              </CardContent>
            </Card>
          )}
          {isAdmin && <Button variant="ghost" className="w-full text-destructive" onClick={remove}><Trash2 className="size-4" />{t("order.delete")}</Button>}
        </div>
      </div>
      {client && <SendMessageDialog open={msgOpen} onOpenChange={setMsgOpen} client={client} order={order} defaultKind={order.status === "ready" ? "order_ready" : "reminder"} />}
    </div>
  );
}

function Info({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="min-w-0">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium break-words">{value}</div>
      {sub ? <div className="text-xs text-muted-foreground">{sub}</div> : null}
    </div>
  );
}
