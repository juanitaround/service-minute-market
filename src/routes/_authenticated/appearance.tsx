import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/status-badge";
import { BrandLogo } from "@/components/brand-logo";
import { useT, type TKey } from "@/lib/i18n";
import { settingsQuery } from "@/lib/queries";
import { applyBrandColors, isHex } from "@/lib/branding";

export const Route = createFileRoute("/_authenticated/appearance")({
  head: () => ({ meta: [{ title: "Uiterlijk & tickets — T.C Services portal" }, { name: "description", content: "Kleuren, logo en tickets aanpassen." }, { property: "og:title", content: "Uiterlijk & tickets — T.C Services portal" }, { property: "og:description", content: "Kleuren, logo en tickets aanpassen." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery()),
  component: Appearance,
  errorComponent: ({ error }: ErrorComponentProps) => <p className="text-destructive">{error instanceof Error ? error.message : "Error"}</p>,
  notFoundComponent: () => <p className="text-muted-foreground">404</p>,
});

const DEFAULTS = { brand_color: "#1f6b55", accent_color: "#f2c94c" };
type Toggle = "ticket_show_qr" | "ticket_show_client" | "ticket_show_logo" | "ticket_show_terms";
const TOGGLES: [Toggle, TKey][] = [["ticket_show_logo", "look.showLogo"], ["ticket_show_qr", "look.showQr"], ["ticket_show_client", "look.showClient"], ["ticket_show_terms", "look.showTerms"]];

function Appearance() {
  const { t } = useT();
  const qc = useQueryClient();
  const { data: s } = useSuspenseQuery(settingsQuery());
  const [f, setF] = useState({
    brand_color: s.brand_color, accent_color: s.accent_color, ticket_header: s.ticket_header, vat_number: s.vat_number,
    ticket_footer_nl: s.ticket_footer_nl, ticket_footer_fr: s.ticket_footer_fr, ticket_footer_en: s.ticket_footer_en,
    ticket_show_qr: s.ticket_show_qr, ticket_show_client: s.ticket_show_client, ticket_show_logo: s.ticket_show_logo, ticket_show_terms: s.ticket_show_terms,
  });
  const [busy, setBusy] = useState(false);

  const setColor = (k: "brand_color" | "accent_color", v: string) => {
    const next = { ...f, [k]: v };
    setF(next);
    applyBrandColors(next.brand_color, next.accent_color);
  };
  async function save(extra: { logo_path?: string | null } = {}) {
    if (!isHex(f.brand_color) || !isHex(f.accent_color)) { toast.error(t("common.error")); return; }
    const r = await supabase.from("settings").update({ ...f, ...extra }).eq("id", 1);
    if (r.error) { toast.error(t("common.error"), { description: r.error.message }); return; }
    toast.success(t("common.saved"));
    qc.invalidateQueries({ queryKey: ["settings"] });
  }
  async function upload(file: File) {
    setBusy(true);
    const ext = file.name.split(".").pop()?.toLowerCase() || "png";
    const path = `logo-${Date.now()}.${ext}`;
    const up = await supabase.storage.from("branding").upload(path, file, { contentType: file.type });
    setBusy(false);
    if (up.error) { toast.error(t("common.error"), { description: up.error.message }); return; }
    if (s.logo_path) await supabase.storage.from("branding").remove([s.logo_path]);
    await save({ logo_path: path });
  }
  async function removeLogo() {
    if (s.logo_path) await supabase.storage.from("branding").remove([s.logo_path]);
    await save({ logo_path: null });
  }

  const color = (k: "brand_color" | "accent_color", label: TKey) => (
    <div className="space-y-1.5">
      <Label htmlFor={k}>{t(label)}</Label>
      <div className="flex gap-2">
        <input id={k} type="color" value={isHex(f[k]) ? f[k] : "#000000"} onChange={(e) => setColor(k, e.target.value)} className="h-10 w-14 cursor-pointer rounded-md border bg-transparent p-1" />
        <Input aria-label={t(label)} value={f[k]} onChange={(e) => setColor(k, e.target.value)} className="font-mono" dir="ltr" />
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t("look.title")}><Button onClick={() => save()}>{t("common.save")}</Button></PageHeader>
      <p className="-mt-4 text-muted-foreground">{t("look.hint")}</p>
      <Card>
        <CardHeader><CardTitle className="text-lg">{t("look.colors")}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">{color("brand_color", "look.primary")}{color("accent_color", "look.accent")}</div>
          <div className="flex flex-wrap gap-2">
            <Button type="button">{t("look.primary")}</Button>
            <Button type="button" className="bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/90">{t("look.accent")}</Button>
            <Button type="button" variant="ghost" onClick={() => { setColor("brand_color", DEFAULTS.brand_color); setF((x) => ({ ...x, ...DEFAULTS })); applyBrandColors(DEFAULTS.brand_color, DEFAULTS.accent_color); }}>{t("look.reset")}</Button>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-lg">{t("look.logo")}</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap items-center gap-4">
          <div className="rounded-xl bg-sidebar p-3"><BrandLogo path={s.logo_path} className="size-16" /></div>
          <Button asChild variant="secondary" disabled={busy}>
            <label className="cursor-pointer"><Upload className="size-4" />{t("look.upload")}<input type="file" accept="image/*" className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; if (file) void upload(file); e.target.value = ""; }} /></label>
          </Button>
          {s.logo_path && <Button variant="ghost" onClick={removeLogo}><Trash2 className="size-4" />{t("look.remove")}</Button>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-lg">{t("look.ticket")}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="th">{t("look.header")}</Label><Input id="th" value={f.ticket_header} onChange={(e) => setF({ ...f, ticket_header: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="vat">{t("look.vat")}</Label><Input id="vat" dir="ltr" value={f.vat_number} onChange={(e) => setF({ ...f, vat_number: e.target.value })} /></div>
          </div>
          {([["ticket_footer_nl", "look.footerNl"], ["ticket_footer_fr", "look.footerFr"], ["ticket_footer_en", "look.footerEn"]] as const).map(([k, l]) => (
            <div key={k} className="space-y-1.5"><Label htmlFor={k}>{t(l)}</Label><Textarea id={k} rows={2} dir="ltr" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></div>
          ))}
          <div className="grid gap-3 sm:grid-cols-2">
            {TOGGLES.map(([k, l]) => (
              <div key={k} className="flex items-center justify-between gap-3 rounded-lg border p-3">
                <Label htmlFor={k}>{t(l)}</Label>
                <Switch id={k} checked={f[k]} onCheckedChange={(v) => setF({ ...f, [k]: v })} />
              </div>
            ))}
          </div>
          <Button onClick={() => save()}>{t("common.save")}</Button>
        </CardContent>
      </Card>
    </div>
  );
}
