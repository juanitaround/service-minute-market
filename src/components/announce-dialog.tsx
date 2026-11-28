import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { buildVars, logMessage } from "@/components/send-message-dialog";
import { useT } from "@/lib/i18n";
import { clientsQuery, templatesQuery, type Promotion } from "@/lib/queries";
import { messageLink, renderTemplate, templateBody, type Channel } from "@/lib/messages";

export function AnnounceDialog({ promo, onOpenChange }: { promo: Promotion | null; onOpenChange: (o: boolean) => void }) {
  const { t } = useT();
  const qc = useQueryClient();
  const { data: clients = [] } = useQuery(clientsQuery());
  const { data: templates = [] } = useQuery(templatesQuery());
  const promoTpls = templates.filter((x) => x.active && x.kind === "promotion");
  const [tplId, setTplId] = useState("");
  const [channel, setChannel] = useState<Channel>("whatsapp");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [done, setDone] = useState<Set<string>>(new Set());
  const reachable = useMemo(() => clients.filter((c) => (channel === "email" ? c.email : c.phone)), [clients, channel]);

  useEffect(() => {
    if (promo) { setDone(new Set()); setSelected(new Set(reachable.map((c) => c.id))); if (!tplId && promoTpls[0]) setTplId(promoTpls[0].id); }
  }, [promo]); // eslint-disable-line react-hooks/exhaustive-deps

  const tpl = templates.find((x) => x.id === tplId);
  const queue = reachable.filter((c) => selected.has(c.id) && !done.has(c.id));

  async function openNext() {
    const c = queue[0];
    if (!c || !tpl || !promo) return;
    const body = renderTemplate(templateBody(tpl, c.language), buildVars(c, null, promo));
    const to = (channel === "email" ? c.email : c.phone)!;
    window.open(messageLink(channel, to, body, promo.name), "_blank", "noopener");
    const r = await logMessage({ client_id: c.id, template_id: tpl.id, channel, recipient: to, body });
    if (r.error) toast.error(t("common.error"));
    setDone((d) => new Set(d).add(c.id));
    qc.invalidateQueries({ queryKey: ["message-logs"] });
  }

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const total = reachable.filter((c) => selected.has(c.id)).length;

  return (
    <Dialog open={!!promo} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{t("promos.announce")} — {promo?.name}</DialogTitle></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>{t("msg.template")}</Label>
            <Select value={tplId} onValueChange={setTplId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{promoTpls.map((x) => <SelectItem key={x.id} value={x.id}>{x.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{t("msg.channel")}</Label>
            <Select value={channel} onValueChange={(v) => setChannel(v as Channel)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="whatsapp">WhatsApp</SelectItem><SelectItem value="sms">SMS</SelectItem><SelectItem value="email">E-mail</SelectItem></SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>{t("msg.recipients")}</Label>
            <Button variant="link" size="sm" onClick={() => setSelected(new Set(reachable.map((c) => c.id)))}>{t("msg.selectAll")}</Button>
          </div>
          <div className="max-h-56 divide-y overflow-y-auto rounded-lg border">
            {reachable.map((c) => (
              <label key={c.id} className="flex items-center gap-3 p-2 text-sm">
                <Checkbox checked={selected.has(c.id)} onCheckedChange={() => toggle(c.id)} />
                <span className="min-w-0 flex-1 truncate">{c.full_name}</span>
                <span className="text-xs uppercase text-muted-foreground">{c.language}</span>
                {done.has(c.id) && <span className="text-xs text-success">✓</span>}
              </label>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">{t("msg.progress", { done: total - queue.length, total })}</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t("common.close")}</Button>
          <Button onClick={openNext} disabled={!tpl || queue.length === 0}>{t("msg.openNext")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
