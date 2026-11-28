import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/status-badge";
import { useT } from "@/lib/i18n";
import type { AppRole } from "@/hooks/use-auth";

const usersQuery = () => queryOptions({
  queryKey: ["users"],
  queryFn: async () => {
    const [p, r] = await Promise.all([supabase.from("profiles").select("*").order("created_at"), supabase.from("user_roles").select("*")]);
    if (p.error) throw new Error(p.error.message);
    if (r.error) throw new Error(r.error.message);
    return (p.data ?? []).map((x) => ({ ...x, role: (r.data ?? []).find((y) => y.user_id === x.id)?.role ?? null }));
  },
});

export const Route = createFileRoute("/_authenticated/users")({
  head: () => ({ meta: [{ title: "Gebruikers — T.C Services portal" }, { name: "description", content: "Gebruikers" }, { property: "og:title", content: "Gebruikers — T.C Services portal" }, { property: "og:description", content: "Gebruikers" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(usersQuery()),
  component: UsersPage,
});

function UsersPage() {
  const { t } = useT();
  const qc = useQueryClient();
  const { data: team } = useSuspenseQuery(usersQuery());
  async function setRole(userId: string, role: AppRole | "none") {
    const d = await supabase.from("user_roles").delete().eq("user_id", userId);
    if (d.error) { toast.error(t("common.error"), { description: d.error.message }); return; }
    if (role !== "none") {
      const i = await supabase.from("user_roles").insert({ user_id: userId, role });
      if (i.error) { toast.error(t("common.error"), { description: i.error.message }); return; }
    }
    toast.success(t("common.saved"));
    qc.invalidateQueries({ queryKey: ["users"] });
    qc.invalidateQueries({ queryKey: ["my-roles"] });
  }
  return (
    <div>
      <PageHeader title={t("users.title")} />
      <p className="-mt-4 mb-6 text-muted-foreground">{t("users.hint")}</p>
      <Card className="divide-y p-0">
        {team.map((m) => (
          <div key={m.id} className="grid grid-cols-[minmax(0,1fr)_160px] items-center gap-3 p-4">
            <div className="min-w-0"><div className="truncate font-medium">{m.full_name || m.email}</div><div className="truncate text-xs text-muted-foreground">{m.email}</div></div>
            <Select value={m.role ?? "none"} onValueChange={(v) => setRole(m.id, v as AppRole | "none")}>
              <SelectTrigger aria-label={t("team.role")}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("roles.none")}</SelectItem>
                <SelectItem value="admin">{t("roles.admin")}</SelectItem>
                <SelectItem value="office">{t("roles.office")}</SelectItem>
                <SelectItem value="worker">{t("roles.worker")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        ))}
      </Card>
    </div>
  );
}
