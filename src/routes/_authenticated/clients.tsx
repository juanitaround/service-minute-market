import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ClientDialog } from "@/components/client-dialog";
import { PageHeader } from "@/components/status-badge";
import { useT } from "@/lib/i18n";
import { clientsQuery, creditsQuery, ordersQuery, type Client } from "@/lib/queries";
import { fmtMinutes } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/clients")({
  head: () => ({ meta: [{ title: "Klanten — T.C Services portal" }, { name: "description", content: "Klanten" }, { property: "og:title", content: "Klanten — T.C Services portal" }, { property: "og:description", content: "Klanten" }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context: { queryClient: qc } }) => Promise.all([qc.ensureQueryData(clientsQuery()), qc.ensureQueryData(creditsQuery()), qc.ensureQueryData(ordersQuery())]),
  component: Clients,
});

function Clients() {
  const { t } = useT();
  const { data: clients } = useSuspenseQuery(clientsQuery());
  const { data: credits } = useSuspenseQuery(creditsQuery());
  const { data: orders } = useSuspenseQuery(ordersQuery());
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<Client | null>(null);
  const [open, setOpen] = useState(false);
  const list = clients.filter((c) => !q || [c.full_name, c.phone, c.email].some((v) => (v ?? "").toLowerCase().includes(q.toLowerCase())));
  const count = (id: string) => orders.filter((o) => o.client_id === id).length;
  return (
    <div>
      <PageHeader title={t("clients.title")}>
        <Button onClick={() => { setEdit(null); setOpen(true); }}><Plus className="size-4" />{t("clients.new")}</Button>
      </PageHeader>
      <Input className="mb-4" placeholder={t("common.search")} value={q} onChange={(e) => setQ(e.target.value)} />
      <Card className="divide-y overflow-hidden p-0">
        {list.length === 0 && <p className="p-6 text-sm text-muted-foreground">{t("clients.empty")}</p>}
        {list.map((c) => (
          <div key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2"><span className="truncate font-medium">{c.full_name}</span><Badge variant="outline" className="uppercase">{c.language}</Badge></div>
              <div className="truncate text-xs text-muted-foreground">{[t(c.region === "brussels" ? "region.brussels" : "region.flanders"), c.phone, c.email].filter(Boolean).join(" · ")}</div>
              <div className="text-xs text-muted-foreground">{t("clients.orders")}: {count(c.id)} · {t("credit.label")}: {fmtMinutes(credits[c.id] ?? 0, t)}</div>
            </div>
            <div className="flex gap-1">
              <Button size="icon" variant="ghost" aria-label={t("common.edit")} onClick={() => { setEdit(c); setOpen(true); }}><Pencil className="size-4" /></Button>
            </div>
          </div>
        ))}
      </Card>
      <ClientDialog open={open} onOpenChange={setOpen} client={edit} />
    </div>
  );
}
