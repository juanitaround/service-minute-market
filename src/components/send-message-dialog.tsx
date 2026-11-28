import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/lib/i18n";
import { templatesQuery, type Client, type Order, type Promotion } from "@/lib/queries";
import { messageLink, renderTemplate, templateBody, type Channel } from "@/lib/messages";
import { CLIENT_LOCALE, fmtDate } from "@/lib/format";
import type { ClientLang } from "@/lib/i18n";

export function buildVars(client: Pick<Client, "full_name" | "language">, order?: Order | null, promo?: Promotion | null) {
  const loc = CLIENT_LOCALE[(client.language as ClientLang) ?? "nl"] ?? "nl-BE";
  return {
    name: client.full_name,
    ticket: order?.ticket_number ?? "",
    cheques: order ? String(order.cheques_due) : "",
    minutes: order ? String(order.total_minutes) : "",
    pickup_date: order?.pickup_date ? fmtDate(order.pickup_date, loc) : "",
    promotion: promo ? promo.description || promo.name : "",
    promo_end: promo ? fmtDate(promo.ends_on, loc) : "",
  };
}

export async function logMessage(row: { client_id: string; order_id?: string | null; template_id?: string | null; channel: Channel; recipient: string; body: string }) {
  const { data: u } = await supabase.auth.getUser();
  return supabase.from("message_logs").insert({ ...row, sent_by: u.user?.id ?? null });
}

export function SendMessageDialog({ open, onOpenChange, client, order, defaultKind }: { open: boolean; onOpenChange: (o: boolean) => void; client: Client; order?: Order | null; defaultKind?: string }) {
  const { t } = useT();
  const qc = useQueryClient();
  const { data: templates = [] } = useQuery(templatesQuery());
  const active = templates.filter((x) => x.active && x.kind !== "promotion");
  const [tplId, setTplId] = useState("");
  const [channel, setChannel] = useState<Channel>(client.phone ? "whatsapp" : "email");
  const [body, setBody] = useState("");

  useEffect(() => {
    if (!open) return;
    const first = active.find((x) => x.kind === defaultKind) ?? active[0];
    if (first && !tplId) setTplId(first.id);
  }, [open, active, defaultKind, tplId]);
  useEffect(() => {
    const tpl = templates.find((x) => x.id === tplId);
    if (tpl) setBody(renderTemplate(templateBody(tpl, client.language), buildVars(client, order)));
  }, [tplId, templates, client, order]);

  const recipient = channel === "email" ? client.email : client.phone;

  async function send() {
    if (!recipient) { toast.error(t("msg.noContact")); return; }
    window.open(messageLink(channel, recipient, body, t("app.name")), "_blank", "noopener");
    const r = await logMessage({ client_id: client.id, order_id: order?.id ?? null, template_id: tplId || null, channel, recipient, body });
    if (r.error) toast.error(t("common.error"), { description: r.error.message });
    else toast.success(t("msg.logged"));
    qc.invalidateQueries({ queryKey: ["message-logs"] });
    if (order) qc.invalidateQueries({ queryKey: ["order", order.id] });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("order.sendMessage")} — {client.full_name}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t("msg.template")}</Label>
              <Select value={tplId} onValueChange={setTplId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{active.map((x) => <SelectItem key={x.id} value={x.id}>{x.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t("msg.channel")}</Label>
              <Select value={channel} onValueChange={(v) => setChannel(v as Channel)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  <SelectItem value="sms">SMS</SelectItem>
                  <SelectItem value="email">E-mail</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="msg-body">{t("msg.preview")}</Label>
            <Textarea id="msg-body" rows={5} value={body} onChange={(e) => setBody(e.target.value)} />
            <p className="text-xs text-muted-foreground">{t("msg.recipient")}: {recipient || "—"}</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button onClick={send} disabled={!recipient || !body}>{t("msg.send")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
