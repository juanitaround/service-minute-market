import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CLIENT_LANGS, useT } from "@/lib/i18n";
import type { Client } from "@/lib/queries";

type Form = { full_name: string; phone: string; email: string; address: string; language: string; voucher_type: string; notes: string; region: string; opening_credit_minutes: string };
const EMPTY: Form = { full_name: "", phone: "", email: "", address: "", language: "nl", voucher_type: "electronic", notes: "", region: "flanders", opening_credit_minutes: "0" };

export function ClientDialog({ open, onOpenChange, client, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; client?: Client | null; onSaved?: (c: Client) => void }) {
  const { t } = useT();
  const qc = useQueryClient();
  const [f, setF] = useState<Form>(EMPTY);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) setF(client ? { full_name: client.full_name, phone: client.phone ?? "", email: client.email ?? "", address: client.address ?? "", language: client.language, voucher_type: client.voucher_type, notes: client.notes ?? "", region: client.region, opening_credit_minutes: String(client.opening_credit_minutes) } : EMPTY);
  }, [open, client]);
  const set = (k: keyof Form) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const row = { ...f, phone: f.phone || null, email: f.email || null, address: f.address || null, notes: f.notes || null, opening_credit_minutes: Math.max(0, parseInt(f.opening_credit_minutes, 10) || 0) };
    qc.invalidateQueries({ queryKey: ["credits"] });
    const res = client
      ? await supabase.from("clients").update(row).eq("id", client.id).select().single()
      : await supabase.from("clients").insert(row).select().single();
    setBusy(false);
    if (res.error) { toast.error(t("common.error"), { description: res.error.message }); return; }
    toast.success(t("common.saved"));
    qc.invalidateQueries({ queryKey: ["clients"] });
    onSaved?.(res.data);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{client ? t("clients.edit") : t("clients.new")}</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5"><Label htmlFor="c-name">{t("common.name")}</Label><Input id="c-name" value={f.full_name} onChange={(e) => set("full_name")(e.target.value)} required /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="c-phone">{t("common.phone")}</Label><Input id="c-phone" type="tel" value={f.phone} onChange={(e) => set("phone")(e.target.value)} placeholder="0470 12 34 56" /></div>
            <div className="space-y-1.5"><Label htmlFor="c-email">{t("common.email")}</Label><Input id="c-email" type="email" value={f.email} onChange={(e) => set("email")(e.target.value)} /></div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t("clients.region")}</Label>
              <Select value={f.region} onValueChange={set("region")}>
                <SelectTrigger aria-label={t("clients.region")}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="flanders">{t("region.flanders")}</SelectItem>
                  <SelectItem value="brussels">{t("region.brussels")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label htmlFor="c-credit">{t("clients.openingCredit")}</Label><Input id="c-credit" type="number" min={0} value={f.opening_credit_minutes} onChange={(e) => set("opening_credit_minutes")(e.target.value)} /><p className="text-xs text-muted-foreground">{t("clients.openingCreditHint")}</p></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="c-addr">{t("common.address")}</Label><Input id="c-addr" value={f.address} onChange={(e) => set("address")(e.target.value)} /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t("common.language")}</Label>
              <Select value={f.language} onValueChange={set("language")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CLIENT_LANGS.map((l) => <SelectItem key={l.code} value={l.code}>{l.label}</SelectItem>)}</SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">{t("clients.languageHint")}</p>
            </div>
            <div className="space-y-1.5">
              <Label>{t("clients.voucherHint")}</Label>
              <Select value={f.voucher_type} onValueChange={set("voucher_type")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="electronic">{t("voucher.electronic")}</SelectItem>
                  <SelectItem value="paper">{t("voucher.paper")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="c-notes">{t("common.notes")}</Label><Textarea id="c-notes" value={f.notes} onChange={(e) => set("notes")(e.target.value)} /></div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
            <Button type="submit" disabled={busy}>{t("common.save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
