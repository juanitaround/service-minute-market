import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/status-badge";
import { useT } from "@/lib/i18n";
import { articlesQuery, type Article } from "@/lib/queries";
import { articleName } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/articles")({
  head: () => ({ meta: [{ title: "Artikelen — T.C Services portal" }, { name: "description", content: "Artikelen" }, { property: "og:title", content: "Artikelen — T.C Services portal" }, { property: "og:description", content: "Artikelen" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(articlesQuery()),
  component: Articles,
});

type F = { name_nl: string; name_fr: string; name_en: string; minutes: string; sort_order: string; active: boolean };

function Articles() {
  const { t, lang } = useT();
  const qc = useQueryClient();
  const { data: articles } = useSuspenseQuery(articlesQuery());
  const [edit, setEdit] = useState<Article | null>(null);
  const [form, setForm] = useState<F | null>(null);
  function openForm(a: Article | null) {
    setEdit(a);
    setForm(a ? { name_nl: a.name_nl, name_fr: a.name_fr, name_en: a.name_en, minutes: String(a.minutes), sort_order: String(a.sort_order), active: a.active } : { name_nl: "", name_fr: "", name_en: "", minutes: "5", sort_order: String(articles.length + 1), active: true });
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    const row = { ...form, minutes: parseInt(form.minutes, 10) || 0, sort_order: parseInt(form.sort_order, 10) || 0 };
    const r = edit ? await supabase.from("articles").update(row).eq("id", edit.id) : await supabase.from("articles").insert(row);
    if (r.error) { toast.error(t("common.error"), { description: r.error.message }); return; }
    toast.success(t("common.saved"));
    qc.invalidateQueries({ queryKey: ["articles"] });
    setForm(null);
  }
  async function remove(a: Article) {
    if (!window.confirm(t("common.confirmDelete"))) return;
    await supabase.from("articles").delete().eq("id", a.id);
    qc.invalidateQueries({ queryKey: ["articles"] });
  }
  return (
    <div>
      <PageHeader title={t("articles.title")}><Button onClick={() => openForm(null)}><Plus className="size-4" />{t("articles.new")}</Button></PageHeader>
      <Card className="divide-y p-0">
        {articles.length === 0 && <p className="p-6 text-sm text-muted-foreground">{t("articles.empty")}</p>}
        {articles.map((a) => (
          <div key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 p-4">
            <div className="min-w-0"><div className={a.active ? "truncate font-medium" : "truncate font-medium text-muted-foreground line-through"}>{articleName(a, lang)}</div><div className="truncate text-xs text-muted-foreground" dir="ltr">{a.name_nl} · {a.name_fr} · {a.name_en}</div></div>
            <div className="font-semibold tabular-nums">{a.minutes} {t("units.min")}</div>
            <div className="flex"><Button size="icon" variant="ghost" aria-label={t("common.edit")} onClick={() => openForm(a)}><Pencil className="size-4" /></Button><Button size="icon" variant="ghost" aria-label={t("common.delete")} onClick={() => remove(a)}><Trash2 className="size-4" /></Button></div>
          </div>
        ))}
      </Card>
      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{edit ? t("common.edit") : t("articles.new")}</DialogTitle></DialogHeader>
          {form && (
            <form onSubmit={save} className="space-y-3">
              {(["name_nl", "name_fr", "name_en"] as const).map((k) => (
                <div key={k} className="space-y-1.5"><Label htmlFor={k}>{t(k === "name_nl" ? "articles.nameNl" : k === "name_fr" ? "articles.nameFr" : "articles.nameEn")}</Label><Input id={k} dir="ltr" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} required={k === "name_nl"} /></div>
              ))}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5"><Label htmlFor="a-min">{t("articles.minutes")}</Label><Input id="a-min" type="number" min={0} value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value })} /></div>
                <div className="space-y-1.5"><Label htmlFor="a-sort">{t("articles.sort")}</Label><Input id="a-sort" type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} /></div>
              </div>
              <div className="flex items-center gap-2"><Switch id="a-act" checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} /><Label htmlFor="a-act">{t("common.active")}</Label></div>
              <DialogFooter><Button type="button" variant="outline" onClick={() => setForm(null)}>{t("common.cancel")}</Button><Button type="submit">{t("common.save")}</Button></DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
