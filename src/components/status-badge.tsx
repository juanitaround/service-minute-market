import { Badge } from "@/components/ui/badge";
import { useT } from "@/lib/i18n";
import type { OrderStatus } from "@/lib/format";
import { cn } from "@/lib/utils";

const STYLES: Record<OrderStatus, string> = {
  received: "bg-secondary text-secondary-foreground",
  in_progress: "bg-warning text-warning-foreground",
  ready: "bg-success text-success-foreground",
  delivered: "bg-muted text-muted-foreground",
  cancelled: "bg-destructive/15 text-destructive",
};

export function StatusBadge({ status, size }: { status: OrderStatus; size?: "lg" }) {
  const { t } = useT();
  return <Badge className={cn("border-transparent", size === "lg" && "px-3 py-1 text-sm font-bold", STYLES[status])}>{t(`status.${status}`)}</Badge>;
}

export const STATUS_STYLES = STYLES;

export function PageHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
