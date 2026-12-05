import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n";
import { feePaidOn } from "@/lib/cheques";
import { fmtDate, fmtEur, today } from "@/lib/format";
import type { Order } from "@/lib/queries";
import { cn } from "@/lib/utils";

/** Admin fee is paid at pick-up: shows the amount and lets staff pick Bancontact QR or cash. */
export function FeePayment({ order, className }: { order: Pick<Order, "id" | "admin_fee_eur" | "payment_method" | "fee_paid_on">; className?: string }) {
  const { t, locale } = useT();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);

  async function pick(m: "bancontact" | "cash") {
    const method = order.payment_method === m ? null : m;
    setBusy(true);
    const r = await supabase.from("orders").update({ payment_method: method, fee_paid_on: feePaidOn(method, order.fee_paid_on, today()) }).eq("id", order.id);
    setBusy(false);
    if (r.error) { toast.error(t("common.error"), { description: r.error.message }); return; }
    await qc.invalidateQueries({ queryKey: ["order", order.id] });
    qc.invalidateQueries({ queryKey: ["orders"] });
  }

  return (
    <div data-testid="fee-payment" className={cn("space-y-2 rounded-lg border p-3", !order.payment_method && Number(order.admin_fee_eur) > 0 && "border-accent bg-accent/10", className)}>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground">{t("fee.label")}</span>
        <span className="text-lg font-bold tabular-nums">{fmtEur(Number(order.admin_fee_eur), locale)}</span>
      </div>
      <p className="text-sm font-medium">{t("pay.choose")}</p>
      <div className="grid grid-cols-2 gap-2">
        {(["bancontact", "cash"] as const).map((m) => (
          <Button key={m} type="button" className="h-12" disabled={busy} aria-pressed={order.payment_method === m} variant={order.payment_method === m ? "default" : "outline"} onClick={() => pick(m)}>{t(`pay.${m}`)}</Button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {order.payment_method && order.fee_paid_on ? `${t("pay.paidOn")} ${fmtDate(order.fee_paid_on, locale)}` : t("pay.atPickup")}
      </p>
    </div>
  );
}
