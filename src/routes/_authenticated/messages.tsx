import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/status-badge";
import { useRoleFlags } from "@/hooks/use-auth";
import { useT } from "@/lib/i18n";
import { logsQuery, templatesQuery, type Template } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/messages")({
  head: () => ({ meta: [{ title: "Berichten — T.C Services portal" }, { name: "description", content: "Berichten" }, { property: "og:title", content: "Berichten — T.C Services portal" }, { property: "og:description", content: "Berichten" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context: { queryClient: qc } }) => Promise.all([qc.ensureQueryData(templatesQuery()), qc.ensureQueryData(logsQuery())]),
  component: Messages,
});

const KINDS = ["order_ready", "reminder", "promotion", "thank_you", "custom"] as const;
type F = { name: string; kind: string; body_nl: string; body_fr: string; body_en: string; active: boolean };

function Messages() {
  const { t, locale } = useT();
  const { isAdmin } = useRoleFlags();
  const qc = useQueryClient();
  const { data: templates } = useSuspenseQuery(templatesQuery());
  const { data: logs } = useSuspenseQuery(logsQuery());
  const [edit, setEdit] = useState<Template | null>(null);
  const [form, setForm] = useState<F | null>(null);

  function openForm(x: Template | null) {
    setEdit(x);
    setForm(x ? { name: x.name, kind: x.kind, body_nl: x.body_nl, body_fr: x.body_fr, body_en: x.body_en, active: x.active } : { name: "", kind: "custom", body_nl: "", body_fr: "", body_en: "", active: true });
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    const r = edit ? await supabase.from("message_templates").update(form).eq("id", edit.id) : await supabase.from("message_templates").insert(form);
    if (r.error) { toast.error(t("common.error"), { description: r.error.message }); return; }
    toast.success(t("common.saved"));
    qc.invalidateQueries({ queryKey: ["templates"] });
    setForm(null);
  }
  async function remove(x: Template) {
    if (!window.confirm(t("common.confirmDelete"))) return;
    await supabase.from("message_templates").delete().eq("id", x.id);
    qc.invalidateQueries({ queryKey: ["templates"] });
  }

  return (
    <div>
      <PageHeader title={t("msg.title")}>{isAdmin && <Button onClick={() => openForm(null)}><Plus className="size-4" />{t("msg.newTemplate")}</Button>}</PageHeader>
      <Tabs defaultValue="templates">
        <TabsList><TabsTrigger value="templates">{t("msg.templates")}</TabsTrigger><TabsTrigger value="log">{t("msg.log")}</TabsTrigger></TabsList>
        <TabsContent value="templates" className="mt-4 grid gap-3 md:grid-cols-2">
          {templates.map((x) => (
            <Card key={x.id}>
              <CardContent className="space-y-2 pt-6">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                  <div className="min-w-0"><div className="truncate font-semibold">{x.name}</div><Badge variant="outline">{t(`kind.${x.kind as (typeof KINDS)[number]}`)}</Badge>{!x.active && <Badge variant="outline" className="ms-1">{t("common.inactive")}</Badge>}</div>
                  {isAdmin && <div className="flex"><Button size="icon" variant="ghost" aria-label={t("common.edit")} onClick={() => openForm(x)}><Pencil className="size-4" /></Button><Button size="icon" variant="ghost" aria-label={t("common.delete")} onClick={() => remove(x)}><Trash2 className="size-4" /></Button></div>}
                </div>
                <p className="text-sm text-muted-foreground" dir="ltr">{x.body_nl}</p>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
        <TabsContent value="log" className="mt-4">
          <Card className="divide-y p-0">
            {logs.length === 0 && <p className="p-6 text-sm text-muted-foreground">{t("msg.empty")}</p>}
            {logs.map((l) => (
              <div key={l.id} className="p-4 text-sm">
                <div className="mb-1 text-xs text-muted-foreground">{new Date(l.sent_at).toLocaleString(locale)} · {l.channel} · {l.clients?.full_name} · {l.recipient}</div>
                <div className="whitespace-pre-wrap" dir="ltr">{l.body}</div>
              </div>
            ))}
          </Card>
        </TabsContent>
      </Tabs>
      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{edit ? t("msg.editTemplate") : t("msg.newTemplate")}</DialogTitle></DialogHeader>
          {form && (
            <form onSubmit={save} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5"><Label htmlFor="m-name">{t("common.name")}</Label><Input id="m-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
                <div className="space-y-1.5"><Label>{t("msg.kind")}</Label>
                  <Select value={form.kind} onValueChange={(v) => setForm({ ...form, kind: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{KINDS.map((k) => <SelectItem key={k} value={k}>{t(`kind.${k}`)}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              {(["body_nl", "body_fr", "body_en"] as const).map((k) => (
                <div key={k} className="space-y-1.5"><Label htmlFor={k}>{t(k === "body_nl" ? "msg.bodyNl" : k === "body_fr" ? "msg.bodyFr" : "msg.bodyEn")}</Label><Textarea id={k} dir="ltr" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} required={k === "body_nl"} /></div>
              ))}
              <p className="text-xs text-muted-foreground" dir="ltr">{t("msg.placeholders")}</p>
              <div className="flex items-center gap-2"><Switch id="m-act" checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} /><Label htmlFor="m-act">{t("common.active")}</Label></div>
              <DialogFooter><Button type="button" variant="outline" onClick={() => setForm(null)}>{t("common.cancel")}</Button><Button type="submit">{t("common.save")}</Button></DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
