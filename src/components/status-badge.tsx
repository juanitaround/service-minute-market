import { Shirt, ShoppingBasket } from "lucide-react";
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

/** Hanger or folded in the laundry basket — shown big so nobody misses it. */
export function FinishBadge({ finish, size }: { finish: string | null; size?: "lg" }) {
  const { t } = useT();
  if (finish !== "hanger" && finish !== "folded") return null;
  return (
    <Badge data-testid="finish-badge" className={cn("gap-1.5 border-transparent bg-accent text-accent-foreground", size === "lg" && "px-4 py-2 text-base font-bold")}>
      {finish === "hanger" ? <Shirt className="size-4" /> : <ShoppingBasket className="size-4" />}{t(`finish.${finish}`)}
    </Badge>
  );
}

export function PageHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
