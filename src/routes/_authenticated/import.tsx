import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Download, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/status-badge";
import { useT } from "@/lib/i18n";
import { clientsQuery } from "@/lib/queries";
import { mapClientRows, type ImportedClient } from "@/lib/client-import";
import { downloadBlob, toCsv } from "@/lib/download";
import { fmtMinutes } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/import")({
  head: () => ({ meta: [{ title: "Importeren — T.C Services portal" }, { name: "description", content: "Klantenlijsten importeren." }, { property: "og:title", content: "Importeren — T.C Services portal" }, { property: "og:description", content: "Klantenlijsten importeren." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(clientsQuery()),
  component: ImportPage,
});

function ImportPage() {
  const { t } = useT();
  const qc = useQueryClient();
  const { data: clients } = useSuspenseQuery(clientsQuery());
  const [rows, setRows] = useState<ImportedClient[]>([]);
  const [busy, setBusy] = useState(false);
  const key = (n: string, p: string | null) => `${n.toLowerCase().trim()}|${(p ?? "").replace(/\D/g, "")}`;
  const existing = new Set(clients.map((c) => key(c.full_name, c.phone)));
  const fresh = rows.filter((r) => !existing.has(key(r.full_name, r.phone)));

  async function read(file: File) {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(await file.arrayBuffer());
    const sheet = wb.Sheets[wb.SheetNames[0] ?? ""];
    if (!sheet) return;
    setRows(mapClientRows(XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" })));
  }
  async function run() {
    setBusy(true);
    const r = await supabase.from("clients").insert(fresh);
    setBusy(false);
    if (r.error) { toast.error(t("common.error"), { description: r.error.message }); return; }
    toast.success(t("import.done", { n: fresh.length }));
    setRows([]);
    qc.invalidateQueries({ queryKey: ["clients"] });
    qc.invalidateQueries({ queryKey: ["credits"] });
  }
  function template() {
    downloadBlob(new Blob([toCsv([["Naam", "Telefoon", "E-mail", "Adres", "Regio", "Taal", "Tegoed (minuten)"], ["An Peeters", "0470 12 34 56", "an@example.be", "Kerkstraat 1, 1000 Brussel", "Brussel", "nl", "45"]])], { type: "text/csv;charset=utf-8" }), "klanten-voorbeeld.csv");
  }

  return (
    <div>
      <PageHeader title={t("import.title")}><Button variant="outline" onClick={template}><Download className="size-4" />{t("import.template")}</Button></PageHeader>
      <Card className="mb-4 space-y-3 p-4">
        <p className="text-sm text-muted-foreground">{t("import.hint")}</p>
        <div className="space-y-1.5"><Label htmlFor="imp">{t("import.file")}</Label><Input id="imp" type="file" accept=".xlsx,.xls,.csv,.ods" onChange={(e) => { const f = e.target.files?.[0]; if (f) read(f); }} /></div>
      </Card>
      {rows.length > 0 && (
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between gap-2 border-b p-4">
            <span className="font-medium">{t("import.preview", { n: rows.length })}</span>
            <Button onClick={run} disabled={busy || fresh.length === 0}><Upload className="size-4" />{t("import.run", { n: fresh.length })}</Button>
          </div>
          <div className="divide-y">
            {rows.map((r, i) => {
              const dup = existing.has(key(r.full_name, r.phone));
              return (
                <div key={i} className={`grid grid-cols-[minmax(0,1fr)_auto] gap-2 p-3 text-sm ${dup ? "opacity-50" : ""}`}>
                  <div className="min-w-0"><div className="truncate font-medium">{r.full_name}</div><div className="truncate text-xs text-muted-foreground">{[t(r.region === "brussels" ? "region.brussels" : "region.flanders"), r.phone, r.email].filter(Boolean).join(" · ")}</div></div>
                  <div className="text-end">{dup ? t("import.duplicate") : fmtMinutes(r.opening_credit_minutes, t)}</div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
