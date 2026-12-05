import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/status-badge";
import { useRoleFlags } from "@/hooks/use-auth";
import { useT } from "@/lib/i18n";
import { closingsQuery, ordersQuery, teamMembersQuery } from "@/lib/queries";
import { workShares } from "@/lib/cheques";
import { fmtMinutes } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/team")({
  head: () => ({ meta: [{ title: "Team — T.C Services portal" }, { name: "description", content: "Teamleden zonder account." }, { property: "og:title", content: "Team — T.C Services portal" }, { property: "og:description", content: "Teamleden zonder account." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context: { queryClient: qc } }) => Promise.all([qc.ensureQueryData(teamMembersQuery()), qc.ensureQueryData(ordersQuery()), qc.ensureQueryData(closingsQuery())]),
  component: TeamPage,
  errorComponent: ({ error }: ErrorComponentProps) => <p className="text-destructive">{error instanceof Error ? error.message : "Error"}</p>,
  notFoundComponent: () => <p className="text-muted-foreground">404</p>,
});

function TeamPage() {
  const { t } = useT();
  const qc = useQueryClient();
  const { isAdmin } = useRoleFlags();
  const { data: members } = useSuspenseQuery(teamMembersQuery());
  const { data: orders } = useSuspenseQuery(ordersQuery());
  const { data: closings } = useSuspenseQuery(closingsQuery());
  const [name, setName] = useState("");

  const refresh = () => qc.invalidateQueries({ queryKey: ["team-members"] });
  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const r = await supabase.from("team_members").insert({ full_name: name.trim(), sort_order: members.length + 1 });
    if (r.error) { toast.error(t("common.error"), { description: r.error.message }); return; }
    setName(""); toast.success(t("common.saved")); refresh();
  }
  async function patch(id: string, p: { full_name?: string; active?: boolean }) {
    const r = await supabase.from("team_members").update(p).eq("id", id);
    if (r.error) { toast.error(t("common.error"), { description: r.error.message }); return; }
    refresh();
  }
  async function remove(id: string) {
    if (!window.confirm(t("common.confirmDelete"))) return;
    const r = await supabase.from("team_members").delete().eq("id", id);
    if (r.error) { toast.error(t("common.error"), { description: r.error.message }); return; }
    refresh();
  }

  return (
    <div>
      <PageHeader title={t("team.title")} />
      <p className="-mt-4 mb-6 text-muted-foreground">{t("team.noLogin")}</p>
      {isAdmin && (
        <form onSubmit={add} className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <Input aria-label={t("common.name")} placeholder={t("common.name")} value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit"><Plus className="size-4" />{t("team.add")}</Button>
        </form>
      )}
      <Card>
        <CardContent className="divide-y p-0">
          {members.length === 0 && <p className="p-6 text-sm text-muted-foreground">{t("team.empty")}</p>}
          {members.map((m) => {
            const mine = orders.filter((o) => o.status !== "cancelled" && o.order_work.some((w) => w.member_id === m.id));
            const done = mine.length;
            const minutes = mine.reduce((s, o) => s + (workShares(o.gross_minutes, o.order_work).find((w) => w.member_id === m.id)?.share ?? 0), 0);
            const taken = orders.filter((o) => o.taken_by === m.id).length;
            const closed = closings.filter((c) => c.closed_by_member === m.id).length;
            return (
              <div key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 sm:flex">
                <div className="min-w-0 flex-1">
                  {isAdmin
                    ? <Input aria-label={t("common.name")} defaultValue={m.full_name} onBlur={(e) => e.target.value.trim() && e.target.value !== m.full_name && patch(m.id, { full_name: e.target.value.trim() })} />
                    : <div className="truncate font-medium">{m.full_name}</div>}
                  <div className="mt-1 text-xs text-muted-foreground">{t("team.takenBy")}: {taken} · {t("team.ordersDone")}: {done} · {t("team.minutesDone")}: {fmtMinutes(minutes, t)} · {t("team.closings")}: {closed}</div>
                </div>
                {isAdmin && (
                  <div className="flex shrink-0 items-center gap-2">
                    <Switch aria-label={t("common.active")} checked={m.active} onCheckedChange={(v) => patch(m.id, { active: v })} />
                    <Button size="icon" variant="ghost" aria-label={t("common.delete")} onClick={() => remove(m.id)}><Trash2 className="size-4" /></Button>
                  </div>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
