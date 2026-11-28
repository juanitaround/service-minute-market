import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { UNITS } from "@/lib/cheques";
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
import { articlesQuery, categoriesQuery, type Article, type Category } from "@/lib/queries";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArticleImage } from "@/components/article-image";
import { articleName } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/articles")({
  head: () => ({ meta: [{ title: "Artikelen — T.C Services portal" }, { name: "description", content: "Artikelen" }, { property: "og:title", content: "Artikelen — T.C Services portal" }, { property: "og:description", content: "Artikelen" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(articlesQuery()), context.queryClient.ensureQueryData(categoriesQuery())]),
  component: Articles,
});

type F = { name_nl: string; name_fr: string; name_en: string; minutes: string; sort_order: string; active: boolean; category_id: string; image_url: string | null; unit: string };

function Articles() {
  const { t, lang } = useT();
  const qc = useQueryClient();
  const { data: articles } = useSuspenseQuery(articlesQuery());
  const [edit, setEdit] = useState<Article | null>(null);
  const { data: categories } = useSuspenseQuery(categoriesQuery());
  const [form, setForm] = useState<F | null>(null);
  const [uploading, setUploading] = useState(false);
  async function upload(file: File) {
    if (!form) return;
    setUploading(true);
    const path = `${crypto.randomUUID()}.${file.name.split(".").pop() ?? "jpg"}`;
    const r = await supabase.storage.from("article-images").upload(path, file, { contentType: file.type });
    setUploading(false);
    if (r.error) { toast.error(t("common.error"), { description: r.error.message }); return; }
    setForm({ ...form, image_url: path });
  }
  function openForm(a: Article | null) {
    setEdit(a);
    setForm(a ? { name_nl: a.name_nl, name_fr: a.name_fr, name_en: a.name_en, minutes: String(a.minutes), sort_order: String(a.sort_order), active: a.active, category_id: a.category_id ?? "none", image_url: a.image_url, unit: a.unit } : { name_nl: "", name_fr: "", name_en: "", minutes: "5", sort_order: String(articles.length + 1), active: true, category_id: categories[0]?.id ?? "none", image_url: null, unit: "piece" });
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    const row = { ...form, category_id: form.category_id === "none" ? null : form.category_id, minutes: parseInt(form.minutes, 10) || 0, sort_order: parseInt(form.sort_order, 10) || 0 };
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
      <Card className="divide-y overflow-hidden p-0">
        {articles.length === 0 && <p className="p-6 text-sm text-muted-foreground">{t("articles.empty")}</p>}
        {[...categories.map((c) => ({ id: c.id, name: articleName(c, lang) })), { id: null, name: t("cat.none") }].map((g) => {
          const list = articles.filter((a) => a.category_id === g.id);
          if (list.length === 0) return null;
          return (<div key={g.id ?? "none"}>
          <div className="bg-muted px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g.name}</div>
          <div className="divide-y">
        {list.map((a) => (
          <div key={a.id} className="grid grid-cols-[56px_minmax(0,1fr)_auto_auto] items-center gap-3 p-4">
            <ArticleImage path={a.image_url} className="size-14 rounded-md" />
            <div className="min-w-0"><div className={a.active ? "truncate font-medium" : "truncate font-medium text-muted-foreground line-through"}>{articleName(a, lang)}</div><div className="truncate text-xs text-muted-foreground" dir="ltr">{a.name_nl} · {a.name_fr} · {a.name_en}</div></div>
            <div className="font-semibold tabular-nums">{a.minutes} {t("units.min")}{a.unit !== "piece" ? ` / ${t(a.unit === "kg" ? "unit.kg" : "unit.m2")}` : ""}</div>
            <div className="flex"><Button size="icon" variant="ghost" aria-label={t("common.edit")} onClick={() => openForm(a)}><Pencil className="size-4" /></Button><Button size="icon" variant="ghost" aria-label={t("common.delete")} onClick={() => remove(a)}><Trash2 className="size-4" /></Button></div>
          </div>
        ))}
          </div></div>);
        })}
      </Card>
      <CategoryManager categories={categories} />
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
              <div className="space-y-1.5">
                <Label>{t("articles.unit")}</Label>
                <Select value={form.unit} onValueChange={(v) => setForm({ ...form, unit: v })}>
                  <SelectTrigger aria-label={t("articles.unit")}><SelectValue /></SelectTrigger>
                  <SelectContent>{UNITS.map((u) => <SelectItem key={u} value={u}>{t(`unit.${u}`)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t("articles.category")}</Label>
                <Select value={form.category_id} onValueChange={(v) => setForm({ ...form, category_id: v })}>
                  <SelectTrigger aria-label={t("articles.category")}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => <SelectItem key={c.id} value={c.id}>{articleName(c, lang)}</SelectItem>)}
                    <SelectItem value="none">{t("cat.none")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="a-img">{t("articles.image")}</Label>
                <div className="flex items-center gap-3">
                  <ArticleImage path={form.image_url} className="size-20 rounded-lg" />
                  <div className="space-y-2 min-w-0">
                    <Input id="a-img" type="file" accept="image/*" disabled={uploading} onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); }} />
                    {form.image_url && <Button type="button" size="sm" variant="ghost" onClick={() => setForm({ ...form, image_url: null })}>{t("articles.removeImage")}</Button>}
                  </div>
                </div>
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

function CategoryManager({ categories }: { categories: Category[] }) {
  const { t } = useT();
  const qc = useQueryClient();
  const [rows, setRows] = useState<Record<string, { name_nl: string; name_fr: string; name_en: string }>>({});
  const [nw, setNw] = useState({ name_nl: "", name_fr: "", name_en: "" });
  const val = (c: Category) => rows[c.id] ?? { name_nl: c.name_nl, name_fr: c.name_fr, name_en: c.name_en };
  const done = (e: { message: string } | null) => { if (e) { toast.error(t("common.error"), { description: e.message }); return false; } qc.invalidateQueries({ queryKey: ["categories"] }); qc.invalidateQueries({ queryKey: ["articles"] }); toast.success(t("common.saved")); return true; };
  async function saveRow(c: Category) { done((await supabase.from("categories").update(val(c)).eq("id", c.id)).error); }
  async function del(c: Category) { if (window.confirm(t("common.confirmDelete"))) done((await supabase.from("categories").delete().eq("id", c.id)).error); }
  async function add() { if (!nw.name_nl.trim()) return; if (done((await supabase.from("categories").insert({ ...nw, sort_order: categories.length + 1 })).error)) setNw({ name_nl: "", name_fr: "", name_en: "" }); }
  const cols = ["name_nl", "name_fr", "name_en"] as const;
  return (
    <Card className="mt-6 space-y-3 p-4">
      <h2 className="font-display text-lg font-semibold">{t("cat.title")}</h2>
      {categories.map((c) => (
        <div key={c.id} className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
          {cols.map((k) => <Input key={k} dir="ltr" aria-label={k} value={val(c)[k]} onChange={(e) => setRows({ ...rows, [c.id]: { ...val(c), [k]: e.target.value } })} />)}
          <div className="flex"><Button size="sm" variant="secondary" onClick={() => saveRow(c)}>{t("common.save")}</Button><Button size="icon" variant="ghost" aria-label={t("common.delete")} onClick={() => del(c)}><Trash2 className="size-4" /></Button></div>
        </div>
      ))}
      <div className="grid gap-2 border-t pt-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
        {cols.map((k) => <Input key={k} dir="ltr" placeholder={k === "name_nl" ? "NL" : k === "name_fr" ? "FR" : "EN"} value={nw[k]} onChange={(e) => setNw({ ...nw, [k]: e.target.value })} />)}
        <Button onClick={add}><Plus className="size-4" />{t("cat.new")}</Button>
      </div>
    </Card>
  );
}
