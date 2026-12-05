import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/status-badge";
import { useT } from "@/lib/i18n";
import { usePrinterT } from "@/lib/printer-i18n";
import { PrinterSettingsDialog } from "@/components/printer-settings-dialog";
import { ratesQuery, settingsQuery } from "@/lib/queries";
import { rateOn } from "@/lib/cheques";
import { fmtDate, fmtEur, today } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Instellingen — T.C Services portal" }, { name: "description", content: "Instellingen" }, { property: "og:title", content: "Instellingen — T.C Services portal" }, { property: "og:description", content: "Instellingen" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context: { queryClient: qc } }) => Promise.all([qc.ensureQueryData(settingsQuery()), qc.ensureQueryData(ratesQuery())]),
  component: SettingsPage,
});

function SettingsPage() {
  const { t, locale } = useT();
  const { t: pt } = usePrinterT();
  const qc = useQueryClient();
  const { data: s } = useSuspenseQuery(settingsQuery());
  const { data: rates } = useSuspenseQuery(ratesQuery());
  const [f, setF] = useState({ company_name: s.company_name, company_address: s.company_address, company_phone: s.company_phone, company_email: s.company_email, terms_nl: s.terms_nl, terms_fr: s.terms_fr, terms_en: s.terms_en });
  const [fee, setFee] = useState(String(s.admin_fee_per_cheque));
  const [cashFloat, setCashFloat] = useState(String(s.cash_float_eur));
  const [from, setFrom] = useState(today());
  const [value, setValue] = useState("");
  const current = rateOn(rates, today());

  async function save() {
    const r = await supabase.from("settings").update({ ...f, admin_fee_per_cheque: Math.max(0, Number(fee) || 0), cash_float_eur: Math.max(0, Number(cashFloat) || 0) }).eq("id", 1);
    if (r.error) { toast.error(t("common.error"), { description: r.error.message }); return; }
    toast.success(t("common.saved"));
    qc.invalidateQueries({ queryKey: ["settings"] });
  }
  async function addRate() {
    const v = Number(value);
    if (!(v > 0)) return;
    const r = await supabase.from("cheque_rates").upsert({ valid_from: from, value_eur: v }, { onConflict: "valid_from" });
    if (r.error) { toast.error(t("common.error"), { description: r.error.message }); return; }
    setValue("");
    qc.invalidateQueries({ queryKey: ["rates"] });
  }
  async function delRate(id: string) {
    if (!window.confirm(t("common.confirmDelete"))) return;
    await supabase.from("cheque_rates").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["rates"] });
  }
  const field = (k: keyof typeof f, label: string) => (
    <div className="space-y-1.5"><Label htmlFor={k}>{label}</Label><Input id={k} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></div>
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t("settings.title")}><PrinterSettingsDialog trigger={<Button variant="outline"><Printer className="size-4" />{pt("printer.title")}</Button>} /><Button onClick={save}>{t("common.save")}</Button></PageHeader>
      <Card>
        <CardHeader><CardTitle className="text-lg">{t("settings.rates")}</CardTitle><p className="text-sm text-muted-foreground">{t("settings.ratesHint")}</p></CardHeader>
        <CardContent className="space-y-3">
          {rates.map((r) => (
            <div key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 rounded-lg border p-3">
              <div>{t("rates.validFrom")} {fmtDate(r.valid_from, locale)} {current?.valid_from === r.valid_from && <Badge className="ms-2">{t("rates.current")}</Badge>}</div>
              <div className="font-semibold">{fmtEur(Number(r.value_eur), locale)}</div>
              <Button size="icon" variant="ghost" aria-label={t("common.delete")} onClick={() => delRate(r.id)}><Trash2 className="size-4" /></Button>
            </div>
          ))}
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div className="space-y-1.5"><Label htmlFor="r-from">{t("rates.validFrom")}</Label><Input id="r-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="r-val">{t("rates.value")}</Label><Input id="r-val" type="number" step="0.01" min={0} value={value} onChange={(e) => setValue(e.target.value)} /></div>
            <Button variant="secondary" onClick={addRate}>{t("rates.add")}</Button>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-lg">{t("settings.company")}</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {field("company_name", t("settings.companyName"))}
          {field("company_address", t("common.address"))}
          {field("company_phone", t("common.phone"))}
          {field("company_email", t("common.email"))}
          <div className="space-y-1.5"><Label htmlFor="fee">{t("fee.perCheque")}</Label><Input id="fee" type="number" min={0} step="0.01" value={fee} onChange={(e) => setFee(e.target.value)} /></div>
          <div className="space-y-1.5"><Label htmlFor="float">{t("cash.float")}</Label><Input id="float" type="number" min={0} step="0.01" value={cashFloat} onChange={(e) => setCashFloat(e.target.value)} /><p className="text-xs text-muted-foreground">{t("cash.floatHint")}</p></div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-lg">{t("settings.terms")}</CardTitle><p className="text-sm text-muted-foreground">{t("settings.termsHint")}</p></CardHeader>
        <CardContent className="space-y-3">
          {(["terms_nl", "terms_fr", "terms_en"] as const).map((k) => (
            <div key={k} className="space-y-1.5"><Label htmlFor={k}>{t(k === "terms_nl" ? "terms.nl" : k === "terms_fr" ? "terms.fr" : "terms.en")}</Label><Textarea id={k} rows={5} dir="ltr" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></div>
          ))}
          <Button onClick={save}>{t("common.save")}</Button>
        </CardContent>
      </Card>
    </div>
  );
}
