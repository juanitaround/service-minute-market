import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useT } from "@/lib/i18n";
import { splitEvenly, workShares } from "@/lib/cheques";
import { fmtMinutes } from "@/lib/format";
import type { OrderWork, TeamMember } from "@/lib/queries";

type Row = { member_id: string; minutes: number };

/** Who worked on an order and how many minutes each did (even split unless minutes are filled in). */
export function WorkSplit({ orderId, total, rows, members }: { orderId: string; total: number; rows: OrderWork[]; members: TeamMember[] }) {
  const { t } = useT();
  const qc = useQueryClient();
  const saved = JSON.stringify(rows.map((r) => [r.member_id, r.minutes]));
  const [list, setList] = useState<Row[]>(rows.map((r) => ({ member_id: r.member_id, minutes: r.minutes })));
  const [busy, setBusy] = useState(false);
  useEffect(() => setList((JSON.parse(saved) as [string, number][]).map(([member_id, minutes]) => ({ member_id, minutes }))), [saved]);

  const dirty = JSON.stringify(list.map((r) => [r.member_id, r.minutes])) !== saved;
  const shares = workShares(total, list);
  const entered = list.reduce((s, r) => s + r.minutes, 0);
  const free = members.filter((m) => m.active && !list.some((r) => r.member_id === m.id));
  const name = (id: string) => members.find((m) => m.id === id)?.full_name ?? "—";

  async function save() {
    setBusy(true);
    const d = await supabase.from("order_work").delete().eq("order_id", orderId);
    const i = d.error || list.length === 0 ? d : await supabase.from("order_work").insert(list.map((r) => ({ order_id: orderId, member_id: r.member_id, minutes: r.minutes })));
    setBusy(false);
    if (i.error) { toast.error(t("common.error"), { description: i.error.message }); return; }
    toast.success(t("common.saved"));
    await qc.invalidateQueries({ queryKey: ["order", orderId] });
    qc.invalidateQueries({ queryKey: ["orders"] });
  }

  return (
    <div className="space-y-3" data-testid="work-split">
      {list.length === 0 && <p className="text-sm text-muted-foreground">{t("work.empty")}</p>}
      {shares.map((r) => (
        <div key={r.member_id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2">
          <div className="min-w-0">
            <div className="truncate font-medium">{name(r.member_id)}</div>
            <div className="text-xs text-muted-foreground">{fmtMinutes(r.share, t)}</div>
          </div>
          <Input type="number" min={0} inputMode="numeric" aria-label={`${t("work.minutes")} ${name(r.member_id)}`} className="h-11 w-24" value={r.minutes === 0 ? "" : r.minutes} placeholder={String(r.share)}
            onChange={(e) => setList((l) => l.map((x) => (x.member_id === r.member_id ? { ...x, minutes: Math.max(0, parseInt(e.target.value, 10) || 0) } : x)))} />
          <Button type="button" size="icon" variant="ghost" aria-label={t("common.delete")} onClick={() => setList((l) => l.filter((x) => x.member_id !== r.member_id))}><Trash2 className="size-4" /></Button>
        </div>
      ))}
      {free.length > 0 && (
        <Select value="" onValueChange={(v) => v && setList((l) => [...l, { member_id: v, minutes: 0 }])}>
          <SelectTrigger aria-label={t("work.add")} className="h-11"><SelectValue placeholder={t("work.add")} /></SelectTrigger>
          <SelectContent>{free.map((m) => <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>)}</SelectContent>
        </Select>
      )}
      {list.length > 1 && (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <p className={`text-sm ${entered > 0 && entered !== total ? "font-semibold text-destructive" : "text-muted-foreground"}`}>
            {entered > 0 ? t("work.assigned", { done: entered, total }) : t("work.hint")}
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => setList((l) => { const e = splitEvenly(total, l.length); return l.map((x, i) => ({ ...x, minutes: e[i] ?? 0 })); })}>{t("work.splitEven")}</Button>
        </div>
      )}
      {dirty && <Button type="button" className="h-11 w-full" disabled={busy} onClick={save}>{t("common.save")}</Button>}
    </div>
  );
}
