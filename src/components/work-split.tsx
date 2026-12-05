import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Minus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useT } from "@/lib/i18n";
import { workShares } from "@/lib/cheques";
import { fmtMinutes } from "@/lib/format";
import type { OrderWork, TeamMember } from "@/lib/queries";

/**
 * Who worked on an order and how many minutes each did. The team fills in the minutes themselves;
 * every change is saved straight away so nobody has to remember it for later.
 */
export function WorkSplit({ orderId, total, rows, members, onAdded }: { orderId: string; total: number; rows: Pick<OrderWork, "member_id" | "minutes">[]; members: TeamMember[]; onAdded?: () => void }) {
  const { t } = useT();
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const shares = workShares(total, rows);
  const entered = rows.reduce((s, r) => s + r.minutes, 0);
  const left = total - entered;
  const free = members.filter((m) => m.active && !rows.some((r) => r.member_id === m.id));
  const name = (id: string) => members.find((m) => m.id === id)?.full_name ?? "—";

  async function run(op: PromiseLike<{ error: { message: string } | null }>) {
    setBusy(true);
    const r = await op;
    setBusy(false);
    if (r.error) { toast.error(t("common.error"), { description: r.error.message }); return false; }
    await Promise.all([qc.invalidateQueries({ queryKey: ["order", orderId] }), qc.invalidateQueries({ queryKey: ["orders"] })]);
    return true;
  }
  async function setMinutes(member: string, minutes: number) {
    const ok = await run(supabase.from("order_work").upsert({ order_id: orderId, member_id: member, minutes: Math.max(0, Math.round(minutes)) }, { onConflict: "order_id,member_id" }));
    if (ok) setDraft((d) => { const n = { ...d }; delete n[member]; return n; });
  }
  async function add(member: string) {
    if (await run(supabase.from("order_work").insert({ order_id: orderId, member_id: member }))) onAdded?.();
  }
  const remove = (member: string) => run(supabase.from("order_work").delete().eq("order_id", orderId).eq("member_id", member));

  return (
    <div className="space-y-3" data-testid="work-split">
      {rows.length === 0 && <p className="text-sm text-muted-foreground">{t("work.empty")}</p>}
      {shares.map((r) => (
        <div key={r.member_id} className="space-y-1.5 rounded-lg border p-2">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <div className="min-w-0 truncate font-semibold">{name(r.member_id)}</div>
            <Button type="button" size="icon" variant="ghost" className="size-8" disabled={busy} aria-label={`${t("common.delete")} ${name(r.member_id)}`} onClick={() => remove(r.member_id)}><Trash2 className="size-4" /></Button>
          </div>
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2">
            <Button type="button" size="icon" variant="outline" className="size-11" disabled={busy || r.minutes <= 0} aria-label={`−5 ${name(r.member_id)}`} onClick={() => setMinutes(r.member_id, r.minutes - 5)}><Minus className="size-4" /></Button>
            <Input type="number" min={0} inputMode="numeric" aria-label={`${t("work.minutes")} ${name(r.member_id)}`} className="h-11 text-center text-base" placeholder="0"
              value={draft[r.member_id] ?? (r.minutes === 0 ? "" : String(r.minutes))}
              onChange={(e) => setDraft((d) => ({ ...d, [r.member_id]: e.target.value }))}
              onBlur={() => { const v = draft[r.member_id]; if (v !== undefined && (parseInt(v, 10) || 0) !== r.minutes) void setMinutes(r.member_id, parseInt(v, 10) || 0); }}
              onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
            <span className="text-sm text-muted-foreground">{t("units.min")}</span>
            <Button type="button" size="icon" variant="outline" className="size-11" disabled={busy} aria-label={`+5 ${name(r.member_id)}`} onClick={() => setMinutes(r.member_id, r.minutes + 5)}><Plus className="size-4" /></Button>
          </div>
          {total > 0 && left > 0 && entered > 0 && (
            <Button type="button" variant="secondary" size="sm" className="w-full" disabled={busy} onClick={() => setMinutes(r.member_id, r.minutes + left)}>{t("work.rest", { min: left })}</Button>
          )}
        </div>
      ))}
      {free.length > 0 && (
        <Select value="" onValueChange={(v) => v && void add(v)}>
          <SelectTrigger aria-label={t("work.add")} className="h-11"><SelectValue placeholder={t("work.add")} /></SelectTrigger>
          <SelectContent>{free.map((m) => <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>)}</SelectContent>
        </Select>
      )}
      {rows.length > 0 && (
        <p data-testid="work-left" className={`flex items-center gap-1.5 text-sm font-semibold ${total > 0 && left < 0 ? "text-destructive" : total > 0 && left === 0 ? "text-success" : "text-foreground"}`}>
          {total <= 0 ? <span className="font-normal text-muted-foreground">{t("work.hint")}</span>
            : entered === 0 && rows.length === 1 ? <span className="font-normal text-muted-foreground">{t("work.allOne", { name: name(rows[0]!.member_id), min: fmtMinutes(total, t) })}</span>
            : left > 0 ? t("work.left", { min: left, total })
            : left < 0 ? t("work.over", { min: -left })
            : <><Check className="size-4" />{t("work.allDone")}</>}
        </p>
      )}
    </div>
  );
}
