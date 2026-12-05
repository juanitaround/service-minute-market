import { useMemo, useState } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Minus, Plus, Shirt, ShoppingBasket, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArticleImage } from "@/components/article-image";
import { ClientDialog } from "@/components/client-dialog";
import { useT } from "@/lib/i18n";
import { articlesQuery, categoriesQuery, clientsQuery, creditsQuery, promotionsQuery, ratesQuery, settingsQuery, teamMembersQuery, type Order, type OrderItem } from "@/lib/queries";
import { adminFee, feePaidOn, euroValue, lineMinutes, orderTotals, promoValidOn, rateOn } from "@/lib/cheques";
import { articleName, fmtDate, fmtEur, fmtMinutes, today } from "@/lib/format";

type Line = { key: string; article_id: string | null; article_name: string; minutes_per_unit: number; quantity: number; unit: string };

export function OrderForm({ order, items, onDone }: { order?: Order; items?: OrderItem[]; onDone?: () => void }) {
  const { t, lang, locale } = useT();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data: clients } = useSuspenseQuery(clientsQuery());
  const { data: articles } = useSuspenseQuery(articlesQuery());
  const { data: promos } = useSuspenseQuery(promotionsQuery());
  const { data: rates } = useSuspenseQuery(ratesQuery());
  const { data: credits } = useSuspenseQuery(creditsQuery());
  const { data: categories } = useSuspenseQuery(categoriesQuery());
  const { data: settings } = useSuspenseQuery(settingsQuery());
  const { data: members } = useSuspenseQuery(teamMembersQuery());
  const [takenBy, setTakenBy] = useState<string>(order?.taken_by ?? "none");
  const [finish, setFinish] = useState<string>(order?.finish ?? "");
  const [cat, setCat] = useState("all");
  const [payMethod, setPayMethod] = useState<string>(order?.payment_method ?? "none");

  const [clientId, setClientId] = useState(order?.client_id ?? "");
  const [orderDate, setOrderDate] = useState(order?.order_date ?? today());
  const [pickupDate, setPickupDate] = useState(order?.pickup_date ?? "");
  const [voucherType, setVoucherType] = useState(order?.voucher_type ?? "electronic");
  const [promoId, setPromoId] = useState(order?.promotion_id ?? "none");
  const [notes, setNotes] = useState(order?.notes ?? "");
  const [lines, setLines] = useState<Line[]>(
    (items ?? []).map((i) => ({ key: i.id, article_id: i.article_id, article_name: i.article_name, minutes_per_unit: i.minutes_per_unit, quantity: i.amount != null ? Number(i.amount) : i.quantity, unit: i.unit })),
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
  const activeArticles = useMemo(() => articles.filter((a) => a.active && (cat === "all" || (cat === "none" ? !a.category_id : a.category_id === cat))), [articles, cat]);
  const hasUncategorised = articles.some((a) => a.active && !a.category_id);
  const fee = adminFee(totals.cheques, Number(settings.admin_fee_per_cheque));

  function addArticle(a: (typeof articles)[number]) {
    setLines((ls) => {
      const ex = ls.find((l) => l.article_id === a.id);
      if (ex) return ls.map((l) => (l === ex ? { ...l, quantity: l.quantity + 1 } : l));
      return [...ls, { key: crypto.randomUUID(), article_id: a.id, article_name: a.name_nl, minutes_per_unit: a.minutes, quantity: 1, unit: a.unit }];
    });
  }
  function addCustom() {
    const m = parseInt(customMin, 10);
    if (!customName.trim() || !(m >= 0)) return;
    setLines((ls) => [...ls, { key: crypto.randomUUID(), article_id: null, article_name: customName.trim(), minutes_per_unit: m, quantity: 1, unit: "piece" }]);
    setCustomName(""); setCustomMin("");
  }
  const update = (key: string, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const displayName = (l: Line) => {
    const a = articles.find((x) => x.id === l.article_id);
    return a ? articleName(a, lang) : l.article_name;
  };

  async function save() {
    if (!clientId) { toast.error(t("order.selectClient")); return; }
    if (!order && !finish) { toast.error(t("finish.pick")); return; }
    const method = payMethod === "none" ? null : payMethod;
    setBusy(true);
    const row = {
      client_id: clientId, order_date: orderDate, pickup_date: pickupDate || null, voucher_type: voucherType,
      promotion_id: promo ? promo.id : null, notes: notes || null,
      gross_minutes: totals.gross, discount_minutes: totals.discount, total_minutes: totals.net,
      credit_used_minutes: totals.creditUsed, credit_added_minutes: totals.creditAdded, cheques_due: totals.cheques,
      admin_fee_eur: fee, payment_method: method, fee_paid_on: feePaidOn(method, order?.fee_paid_on, today()),
      finish: finish || null,
      taken_by: takenBy === "none" ? null : takenBy,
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
      if (lines.length > 0) {
        const ins = await supabase.from("order_items").insert(lines.map((l) => ({
          order_id: id!, article_id: l.article_id, article_name: l.article_name, unit: l.unit, amount: l.quantity,
          minutes_per_unit: l.minutes_per_unit, quantity: Math.max(1, Math.round(l.quantity)), line_minutes: lineMinutes(l.minutes_per_unit, l.quantity),
        })));
        if (ins.error) throw ins.error;
      }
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
    <div className="space-y-4">
      <Card className="border-primary/40">
        <CardContent className="grid gap-3 pt-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <div className="space-y-1.5 min-w-0">
            <Label>{t("orders.client")}</Label>
            <Select value={clientId} onValueChange={setClientId}>
              <SelectTrigger className="h-12 text-base" aria-label={t("orders.client")}><SelectValue placeholder={t("order.selectClient")} /></SelectTrigger>
              <SelectContent>{clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.full_name}{c.phone ? ` · ${c.phone}` : ""}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 min-w-0">
            <Label>{t("team.takenBy")}</Label>
            <Select value={takenBy} onValueChange={setTakenBy}>
              <SelectTrigger className="h-12 text-base" aria-label={t("team.takenBy")}><SelectValue placeholder={t("team.pickMember")} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("stats.unassigned")}</SelectItem>
                {members.filter((m) => m.active || m.id === order?.taken_by).map((m) => <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button type="button" variant="outline" className="h-12 self-end" onClick={() => setClientOpen(true)}><UserPlus className="size-4" />{t("order.newClient")}</Button>
          <div className="space-y-1.5 sm:col-span-3">
            <Label>{t("finish.label")}</Label>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label={t("finish.label")}>
              {(["hanger", "folded"] as const).map((f) => (
                <Button key={f} type="button" aria-pressed={finish === f} variant={finish === f ? "default" : "outline"} className="h-14 text-base" onClick={() => setFinish(f)}>
                  {f === "hanger" ? <Shirt className="size-5" /> : <ShoppingBasket className="size-5" />}{t(`finish.${f}`)}
                </Button>
              ))}
            </div>
          </div>
          {clientId && <p className="text-sm text-muted-foreground sm:col-span-3">{t("credit.available")}: <span className="font-medium text-foreground">{fmtMinutes(available, t)}</span></p>}
        </CardContent>
      </Card>

      {!order && <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{t("order.itemsLater")}</p>}
      <div className={order ? "grid gap-4 lg:grid-cols-5" : "mx-auto max-w-2xl"}>
        {order && <div className="space-y-4 lg:col-span-3 min-w-0">
          <Card>
            <CardContent className="space-y-4 p-3 md:p-4">
              <Tabs value={cat} onValueChange={setCat}>
                <TabsList className="h-auto w-full flex-wrap">
                  <TabsTrigger value="all" className="min-w-[90px] flex-1">{t("cat.all")}</TabsTrigger>
                  {categories.map((c) => <TabsTrigger key={c.id} value={c.id} className="min-w-[110px] flex-1">{articleName(c, lang)}</TabsTrigger>)}
                  {hasUncategorised && <TabsTrigger value="none" className="min-w-[110px] flex-1">{t("cat.none")}</TabsTrigger>}
                </TabsList>
              </Tabs>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {activeArticles.map((a) => (
                  <button key={a.id} type="button" onClick={() => addArticle(a)} className="group flex flex-col overflow-hidden rounded-xl border-2 bg-card text-center transition-all hover:border-primary active:scale-[0.97] touch-manipulation">
                    <ArticleImage path={a.image_url} className="aspect-square w-full" />
                    <div className="p-2">
                      <div className="line-clamp-2 text-sm font-semibold md:text-base">{articleName(a, lang)}</div>
                      <div className="text-xs text-muted-foreground">{a.minutes} {t("units.min")}{a.unit !== "piece" ? ` / ${t(`unit.${a.unit === "kg" ? "kg" : "m2"}`)}` : ""}</div>
                    </div>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_90px_auto] gap-2">
                <Input placeholder={t("order.customItem")} value={customName} onChange={(e) => setCustomName(e.target.value)} />
                <Input type="number" min={0} placeholder={t("units.min")} value={customMin} onChange={(e) => setCustomMin(e.target.value)} />
                <Button type="button" variant="secondary" onClick={addCustom} aria-label={t("order.addItem")}><Plus className="size-4" /></Button>
              </div>
            </CardContent>
          </Card>
        </div>}

        <div className={order ? "space-y-3 lg:col-span-2" : "space-y-3"}>
          {order && <Card>
            <CardHeader className="py-3"><CardTitle className="flex items-center justify-between text-base">{t("order.cart")}<span className="rounded-full bg-secondary px-2 text-sm">{lines.length}</span></CardTitle></CardHeader>
            <CardContent className="max-h-[55vh] space-y-2 overflow-y-auto p-3">
              {lines.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">{t("order.cartEmpty")}</p>}
              {lines.map((l) => {
                const art = articles.find((x) => x.id === l.article_id);
                return (
                  <div key={l.key} className="grid grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-2 rounded-lg border p-2">
                    <ArticleImage path={art?.image_url} className="size-12 rounded-md" />
                    <div className="min-w-0">
                      <div className="truncate font-medium">{displayName(l)}</div>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Input type="number" min={0} aria-label={t("order.minPerUnit")} className="h-7 w-16 px-2 text-xs" value={l.minutes_per_unit} onChange={(e) => update(l.key, { minutes_per_unit: Math.max(0, parseInt(e.target.value, 10) || 0) })} />
                        {t("units.min")}{l.unit !== "piece" ? `/${t(`unit.${l.unit === "kg" ? "kg" : "m2"}`)}` : ""} · {fmtMinutes(lineMinutes(l.minutes_per_unit, l.quantity), t)}
                      </div>
                    </div>
                    {l.unit !== "piece" ? (
                      <div className="flex items-center gap-1">
                        <Input type="number" min={0} step="0.1" inputMode="decimal" aria-label={t("articles.unit")} className="h-8 w-20" value={l.quantity} onChange={(e) => update(l.key, { quantity: Math.max(0, Number(e.target.value.replace(",", ".")) || 0) })} />
                        <span className="text-sm">{t(`unit.${l.unit === "kg" ? "kg" : "m2"}`)}</span>
                        <Button type="button" size="icon" variant="ghost" className="size-8" aria-label={t("common.delete")} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}><Trash2 className="size-4" /></Button>
                      </div>
                    ) : <div className="flex items-center gap-1">
                      <Button type="button" size="icon" variant="outline" className="size-8" aria-label="-" onClick={() => l.quantity > 1 ? update(l.key, { quantity: l.quantity - 1 }) : setLines((ls) => ls.filter((x) => x.key !== l.key))}><Minus className="size-3" /></Button>
                      <span className="w-6 text-center font-medium tabular-nums">{l.quantity}</span>
                      <Button type="button" size="icon" variant="outline" className="size-8" aria-label="+" onClick={() => update(l.key, { quantity: l.quantity + 1 })}><Plus className="size-3" /></Button>
                      <Button type="button" size="icon" variant="ghost" className="size-8" aria-label={t("common.delete")} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}><Trash2 className="size-4" /></Button>
                    </div>}
                  </div>
                );
              })}
            </CardContent>
          </Card>}

          <Card>
            <CardContent className="grid gap-3 p-3 sm:grid-cols-2">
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
              <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="notes">{t("common.notes")}</Label><Textarea id="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
            </CardContent>
          </Card>

          <Card className="border-primary/30">
            <CardContent className="space-y-3 pt-6">
              {order && (<>
              <Row label={t("order.gross")} value={fmtMinutes(totals.gross, t)} />
              {totals.discount > 0 && <Row label={t("order.discount")} value={`− ${fmtMinutes(totals.discount, t)}`} />}
              {totals.creditUsed > 0 && <Row label={t("credit.used")} value={`− ${fmtMinutes(totals.creditUsed, t)}`} />}
              <Row label={t("order.netTotal")} value={fmtMinutes(totals.toPay, t)} strong />
              <div className="rounded-lg bg-sidebar p-4 text-sidebar-foreground">
                <div className="text-xs uppercase tracking-wide text-sidebar-foreground/60">{t("order.chequesDue")}</div>
                <div className="font-display text-4xl font-bold text-sidebar-primary" data-testid="cheques-due">{totals.cheques}</div>
                <div className="text-sm">{totals.cheques === 1 ? t("units.cheque") : t("units.cheques")} · {t("order.chequesExact")} {totals.exact.toLocaleString(locale)}</div>
              </div>
              {totals.creditAdded > 0 && <Row label={t("credit.added")} value={`+ ${fmtMinutes(totals.creditAdded, t)}`} />}
              {rate && (
                <>
                  <Row label={t("order.euroValue")} value={fmtEur(euroValue(totals.cheques * 60, rate), locale)} />
                  <p className="text-xs text-muted-foreground">{t("order.rateInfo", { value: Number(rate.value_eur).toLocaleString(locale), date: fmtDate(rate.valid_from, locale) })}</p>
                </>
              )}
              <div className="space-y-2 rounded-lg border p-3">
                <Row label={t("fee.label")} value={fmtEur(fee, locale)} strong />
                <p className="text-xs text-muted-foreground">{t("pay.atPickup")}</p>
                <div className="grid grid-cols-2 gap-2">
                  {(["bancontact", "cash"] as const).map((m) => (
                    <Button key={m} type="button" variant={payMethod === m ? "default" : "outline"} onClick={() => setPayMethod(payMethod === m ? "none" : m)}>{t(`pay.${m}`)}</Button>
                  ))}
                </div>
              </div>
              </>)}
              <Button className="h-12 w-full text-base" onClick={save} disabled={busy}>{order ? t("common.save") : t("order.create")}</Button>
              {onDone && <Button variant="outline" className="w-full" onClick={onDone}>{t("common.cancel")}</Button>}
            </CardContent>
          </Card>
        </div>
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
