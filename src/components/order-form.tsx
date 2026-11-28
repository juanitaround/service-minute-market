import { useMemo, useState } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Minus, Plus, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ClientDialog } from "@/components/client-dialog";
import { useT } from "@/lib/i18n";
import { articlesQuery, clientsQuery, creditsQuery, promotionsQuery, ratesQuery, type Order, type OrderItem } from "@/lib/queries";
import { euroValue, lineMinutes, orderTotals, promoValidOn, rateOn } from "@/lib/cheques";
import { articleName, fmtDate, fmtEur, fmtMinutes, today } from "@/lib/format";

type Line = { key: string; article_id: string | null; article_name: string; minutes_per_unit: number; quantity: number };

export function OrderForm({ order, items, onDone }: { order?: Order; items?: OrderItem[]; onDone?: () => void }) {
  const { t, lang, locale } = useT();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data: clients } = useSuspenseQuery(clientsQuery());
  const { data: articles } = useSuspenseQuery(articlesQuery());
  const { data: promos } = useSuspenseQuery(promotionsQuery());
  const { data: rates } = useSuspenseQuery(ratesQuery());
  const { data: credits } = useSuspenseQuery(creditsQuery());

  const [clientId, setClientId] = useState(order?.client_id ?? "");
  const [orderDate, setOrderDate] = useState(order?.order_date ?? today());
  const [pickupDate, setPickupDate] = useState(order?.pickup_date ?? "");
  const [voucherType, setVoucherType] = useState(order?.voucher_type ?? "electronic");
  const [promoId, setPromoId] = useState(order?.promotion_id ?? "none");
  const [notes, setNotes] = useState(order?.notes ?? "");
  const [lines, setLines] = useState<Line[]>(
    (items ?? []).map((i) => ({ key: i.id, article_id: i.article_id, article_name: i.article_name, minutes_per_unit: i.minutes_per_unit, quantity: i.quantity })),
  );
  const [customName, setCustomName] = useState("");
  const [customMin, setCustomMin] = useState("");
  const [clientOpen, setClientOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const usablePromos = promos.filter((p) => promoValidOn(p, orderDate) || p.id === order?.promotion_id);
  const promo = promos.find((p) => p.id === promoId) ?? null;
  const ownCredit = order && order.client_id === clientId && order.status !== "cancelled" ? order.credit_added_minutes - order.credit_used_minutes : 0;
  const available = Math.max(0, (credits[clientId] ?? 0) - ownCredit);
  const totals = orderTotals(lines, promo, available);
  const rate = rateOn(rates, orderDate);
  const activeArticles = useMemo(() => articles.filter((a) => a.active), [articles]);

  function addArticle(a: (typeof articles)[number]) {
    setLines((ls) => {
      const ex = ls.find((l) => l.article_id === a.id);
      if (ex) return ls.map((l) => (l === ex ? { ...l, quantity: l.quantity + 1 } : l));
      return [...ls, { key: crypto.randomUUID(), article_id: a.id, article_name: a.name_nl, minutes_per_unit: a.minutes, quantity: 1 }];
    });
  }
  function addCustom() {
    const m = parseInt(customMin, 10);
    if (!customName.trim() || !(m >= 0)) return;
    setLines((ls) => [...ls, { key: crypto.randomUUID(), article_id: null, article_name: customName.trim(), minutes_per_unit: m, quantity: 1 }]);
    setCustomName(""); setCustomMin("");
  }
  const update = (key: string, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const displayName = (l: Line) => {
    const a = articles.find((x) => x.id === l.article_id);
    return a ? articleName(a, lang) : l.article_name;
  };

  async function save() {
    if (!clientId) { toast.error(t("order.selectClient")); return; }
    if (lines.length === 0) { toast.error(t("order.noItems")); return; }
    setBusy(true);
    const row = {
      client_id: clientId, order_date: orderDate, pickup_date: pickupDate || null, voucher_type: voucherType,
      promotion_id: promo ? promo.id : null, notes: notes || null,
      gross_minutes: totals.gross, discount_minutes: totals.discount, total_minutes: totals.net,
      credit_used_minutes: totals.creditUsed, credit_added_minutes: totals.creditAdded, cheques_due: totals.cheques,
    };
    try {
      let id = order?.id;
      if (id) {
        const r = await supabase.from("orders").update(row).eq("id", id);
        if (r.error) throw r.error;
        const d = await supabase.from("order_items").delete().eq("order_id", id);
        if (d.error) throw d.error;
      } else {
        const { data: u } = await supabase.auth.getUser();
        const r = await supabase.from("orders").insert({ ...row, created_by: u.user?.id ?? null }).select("id").single();
        if (r.error) throw r.error;
        id = r.data.id;
      }
      const ins = await supabase.from("order_items").insert(lines.map((l) => ({
        order_id: id!, article_id: l.article_id, article_name: l.article_name,
        minutes_per_unit: l.minutes_per_unit, quantity: l.quantity, line_minutes: lineMinutes(l.minutes_per_unit, l.quantity),
      })));
      if (ins.error) throw ins.error;
      await qc.invalidateQueries({ queryKey: ["orders"] });
      await qc.invalidateQueries({ queryKey: ["credits"] });
      await qc.invalidateQueries({ queryKey: ["order", id] });
      toast.success(order ? t("order.updated") : t("order.created"));
      if (onDone) onDone();
      else navigate({ to: "/orders/$id", params: { id: id! } });
    } catch (e) {
      toast.error(t("common.error"), { description: e instanceof Error ? e.message : String((e as { message?: string }).message ?? "") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-6 min-w-0">
        <Card>
          <CardHeader><CardTitle className="text-lg">{t("order.details")}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t("orders.client")}</Label>
              <div className="flex gap-2">
                <Select value={clientId} onValueChange={setClientId}>
                  <SelectTrigger className="flex-1 min-w-0" aria-label={t("orders.client")}><SelectValue placeholder={t("order.selectClient")} /></SelectTrigger>
                  <SelectContent>{clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.full_name}{c.phone ? ` · ${c.phone}` : ""}</SelectItem>)}</SelectContent>
                </Select>
                <Button type="button" variant="outline" onClick={() => setClientOpen(true)}><UserPlus className="size-4" /><span className="hidden sm:inline">{t("order.newClient")}</span></Button>
              </div>
            </div>
            <div className="space-y-1.5"><Label htmlFor="od">{t("orders.orderDate")}</Label><Input id="od" type="date" value={orderDate} onChange={(e) => setOrderDate(e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="pd">{t("orders.pickupDate")}</Label><Input id="pd" type="date" value={pickupDate} onChange={(e) => setPickupDate(e.target.value)} /></div>
            <div className="space-y-1.5">
              <Label>{t("order.voucherType")}</Label>
              <Select value={voucherType} onValueChange={setVoucherType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="electronic">{t("voucher.electronic")}</SelectItem>
                  <SelectItem value="paper">{t("voucher.paper")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t("order.promotion")}</Label>
              <Select value={promoId} onValueChange={setPromoId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t("order.noPromotion")}</SelectItem>
                  {usablePromos.map((p) => <SelectItem key={p.id} value={p.id}>{p.name} ({p.discount_type === "percent" ? `-${p.discount_value}%` : `-${p.discount_value} ${t("units.min")}`})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="notes">{t("common.notes")}</Label><Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-lg">{t("order.items")}</CardTitle><p className="text-sm text-muted-foreground">{t("order.pickArticle")}</p></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
              {activeArticles.map((a) => (
                <button key={a.id} type="button" onClick={() => addArticle(a)} className="rounded-lg border bg-card p-3 text-start transition-colors hover:border-primary hover:bg-secondary">
                  <div className="truncate font-medium">{articleName(a, lang)}</div>
                  <div className="text-xs text-muted-foreground">{a.minutes} {t("units.min")}</div>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)_90px_auto] gap-2">
              <Input placeholder={t("order.customItem")} value={customName} onChange={(e) => setCustomName(e.target.value)} />
              <Input type="number" min={0} placeholder={t("units.min")} value={customMin} onChange={(e) => setCustomMin(e.target.value)} />
              <Button type="button" variant="secondary" onClick={addCustom} aria-label={t("order.addItem")}><Plus className="size-4" /></Button>
            </div>
            {lines.length > 0 && (
              <div className="divide-y rounded-lg border">
                {lines.map((l) => (
                  <div key={l.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-3 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
                    <div className="min-w-0">
                      <div className="truncate font-medium">{displayName(l)}</div>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Input type="number" min={0} aria-label={t("order.minPerUnit")} className="h-7 w-16 px-2 text-xs" value={l.minutes_per_unit} onChange={(e) => update(l.key, { minutes_per_unit: Math.max(0, parseInt(e.target.value, 10) || 0) })} />
                        {t("units.min")} / {t("order.qty").toLowerCase()}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button type="button" size="icon" variant="outline" className="size-8" aria-label="-" onClick={() => l.quantity > 1 ? update(l.key, { quantity: l.quantity - 1 }) : setLines((ls) => ls.filter((x) => x.key !== l.key))}><Minus className="size-3" /></Button>
                      <span className="w-8 text-center font-medium tabular-nums">{l.quantity}</span>
                      <Button type="button" size="icon" variant="outline" className="size-8" aria-label="+" onClick={() => update(l.key, { quantity: l.quantity + 1 })}><Plus className="size-3" /></Button>
                    </div>
                    <div className="text-end text-sm font-medium tabular-nums sm:w-24">{fmtMinutes(lineMinutes(l.minutes_per_unit, l.quantity), t)}</div>
                    <Button type="button" size="icon" variant="ghost" className="size-8 justify-self-end" aria-label={t("common.delete")} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}><Trash2 className="size-4" /></Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="lg:sticky lg:top-6 h-fit">
        <Card className="border-primary/30">
          <CardContent className="space-y-3 pt-6">
            <Row label={t("order.gross")} value={fmtMinutes(totals.gross, t)} />
            {totals.discount > 0 && <Row label={t("order.discount")} value={`− ${fmtMinutes(totals.discount, t)}`} />}
            {totals.creditUsed > 0 && <Row label={t("credit.used")} value={`− ${fmtMinutes(totals.creditUsed, t)}`} />}
            <Row label={t("order.netTotal")} value={fmtMinutes(totals.toPay, t)} strong />
            <div className="rounded-lg bg-sidebar p-4 text-sidebar-foreground">
              <div className="text-xs uppercase tracking-wide text-sidebar-foreground/60">{t("order.chequesDue")}</div>
              <div className="font-display text-4xl font-bold text-sidebar-primary" data-testid="cheques-due">{totals.cheques}</div>
              <div className="text-sm">{totals.cheques === 1 ? t("units.cheque") : t("units.cheques")} · {t("order.chequesExact")} {totals.exact.toLocaleString(locale)}</div>
            </div>
            {clientId && <Row label={t("credit.available")} value={fmtMinutes(available, t)} />}
            {totals.creditAdded > 0 && <Row label={t("credit.added")} value={`+ ${fmtMinutes(totals.creditAdded, t)}`} />}
            {rate && (
              <>
                <Row label={t("order.euroValue")} value={fmtEur(euroValue(totals.cheques * 60, rate), locale)} />
                <p className="text-xs text-muted-foreground">{t("order.rateInfo", { value: Number(rate.value_eur).toLocaleString(locale), date: fmtDate(rate.valid_from, locale) })}</p>
              </>
            )}
            <Button className="h-12 w-full text-base" onClick={save} disabled={busy}>{order ? t("common.save") : t("order.create")}</Button>
            {onDone && <Button variant="outline" className="w-full" onClick={onDone}>{t("common.cancel")}</Button>}
          </CardContent>
        </Card>
      </div>
      <ClientDialog open={clientOpen} onOpenChange={setClientOpen} onSaved={(c) => setClientId(c.id)} />
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className={strong ? "font-semibold text-base tabular-nums" : "tabular-nums"}>{value}</span>
    </div>
  );
}
