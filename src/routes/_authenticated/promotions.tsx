import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Megaphone, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { AnnounceDialog } from "@/components/announce-dialog";
import { PageHeader } from "@/components/status-badge";
import { useRoleFlags } from "@/hooks/use-auth";
import { useT } from "@/lib/i18n";
import { promotionsQuery, type Promotion } from "@/lib/queries";
import { fmtDate, today } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/promotions")({
  head: () => ({ meta: [{ title: "Promoties — T.C Services portal" }, { name: "description", content: "Promoties" }, { property: "og:title", content: "Promoties — T.C Services portal" }, { property: "og:description", content: "Promoties" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(promotionsQuery()),
  component: Promotions,
});

type F = { name: string; description: string; discount_type: string; discount_value: string; starts_on: string; ends_on: string; active: boolean };

function Promotions() {
  const { t, locale } = useT();
  const { isAdmin } = useRoleFlags();
  const qc = useQueryClient();
  const { data: promos } = useSuspenseQuery(promotionsQuery());
  const [edit, setEdit] = useState<Promotion | null>(null);
  const [form, setForm] = useState<F | null>(null);
  const [announce, setAnnounce] = useState<Promotion | null>(null);
  const d = today();

  function openForm(p: Promotion | null) {
    setEdit(p);
    setForm(p ? { name: p.name, description: p.description ?? "", discount_type: p.discount_type, discount_value: String(p.discount_value), starts_on: p.starts_on, ends_on: p.ends_on, active: p.active }
      : { name: "", description: "", discount_type: "percent", discount_value: "10", starts_on: d, ends_on: d, active: true });
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    const row = { ...form, description: form.description || null, discount_value: Number(form.discount_value) || 0 };
    const r = edit ? await supabase.from("promotions").update(row).eq("id", edit.id) : await supabase.from("promotions").insert(row);
    if (r.error) { toast.error(t("common.error"), { description: r.error.message }); return; }
    toast.success(t("common.saved"));
    qc.invalidateQueries({ queryKey: ["promotions"] });
    setForm(null);
  }
  async function remove(p: Promotion) {
    if (!window.confirm(t("common.confirmDelete"))) return;
    const r = await supabase.from("promotions").delete().eq("id", p.id);
    if (r.error) { toast.error(t("common.error"), { description: r.error.message }); return; }
    qc.invalidateQueries({ queryKey: ["promotions"] });
  }
  const state = (p: Promotion) => p.ends_on < d ? "expired" : p.starts_on > d ? "upcoming" : "current";

  return (
    <div>
      <PageHeader title={t("promos.title")}>{isAdmin && <Button onClick={() => openForm(null)}><Plus className="size-4" />{t("promos.new")}</Button>}</PageHeader>
      {promos.length === 0 && <Card><CardContent className="pt-6 text-muted-foreground">{t("promos.empty")}</CardContent></Card>}
      <div className="grid gap-3 md:grid-cols-2">
        {promos.map((p) => (
          <Card key={p.id}>
            <CardContent className="space-y-3 pt-6">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                <div className="min-w-0">
                  <div className="truncate font-display text-lg font-bold">{p.name}</div>
                  <div className="text-sm text-muted-foreground">{fmtDate(p.starts_on, locale)} → {fmtDate(p.ends_on, locale)}</div>
                </div>
                <div className="font-display text-2xl font-bold text-primary">{p.discount_type === "percent" ? `-${p.discount_value}%` : `-${p.discount_value} ${t("units.min")}`}</div>
              </div>
              {p.description && <p className="text-sm">{p.description}</p>}
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={state(p) === "current" ? "default" : "outline"}>{t(`promos.${state(p)}`)}</Badge>
                {!p.active && <Badge variant="outline">{t("common.inactive")}</Badge>}
                <div className="ms-auto flex gap-1">
                  <Button size="sm" variant="secondary" onClick={() => setAnnounce(p)}><Megaphone className="size-4" />{t("promos.announce")}</Button>
                  {isAdmin && <Button size="icon" variant="ghost" aria-label={t("common.edit")} onClick={() => openForm(p)}><Pencil className="size-4" /></Button>}
                  {isAdmin && <Button size="icon" variant="ghost" aria-label={t("common.delete")} onClick={() => remove(p)}><Trash2 className="size-4" /></Button>}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{edit ? t("promos.edit") : t("promos.new")}</DialogTitle></DialogHeader>
          {form && (
            <form onSubmit={save} className="space-y-3">
              <div className="space-y-1.5"><Label htmlFor="p-name">{t("common.name")}</Label><Input id="p-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
              <div className="space-y-1.5"><Label htmlFor="p-desc">{t("promos.description")}</Label><Textarea id="p-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5"><Label>{t("promos.type")}</Label>
                  <Select value={form.discount_type} onValueChange={(v) => setForm({ ...form, discount_type: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="percent">{t("promos.percent")}</SelectItem><SelectItem value="minutes">{t("promos.minutesOff")}</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5"><Label htmlFor="p-val">{t("promos.value")}</Label><Input id="p-val" type="number" min={0} value={form.discount_value} onChange={(e) => setForm({ ...form, discount_value: e.target.value })} /></div>
                <div className="space-y-1.5"><Label htmlFor="p-s">{t("promos.start")}</Label><Input id="p-s" type="date" value={form.starts_on} onChange={(e) => setForm({ ...form, starts_on: e.target.value })} /></div>
                <div className="space-y-1.5"><Label htmlFor="p-e">{t("promos.end")}</Label><Input id="p-e" type="date" value={form.ends_on} min={form.starts_on} onChange={(e) => setForm({ ...form, ends_on: e.target.value })} /></div>
              </div>
              <div className="flex items-center gap-2"><Switch id="p-act" checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} /><Label htmlFor="p-act">{t("common.active")}</Label></div>
              <DialogFooter><Button type="button" variant="outline" onClick={() => setForm(null)}>{t("common.cancel")}</Button><Button type="submit">{t("common.save")}</Button></DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <AnnounceDialog promo={announce} onOpenChange={(o) => !o && setAnnounce(null)} />
    </div>
  );
}
