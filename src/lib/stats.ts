export type Period = "week" | "month" | "year";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Inclusive date range of the period containing `ref`, shifted by `offset` periods. Weeks run Monday–Sunday. */
export function periodRange(period: Period, ref: string, offset = 0): { start: string; end: string } {
  const d = new Date(`${ref}T12:00:00`);
  if (period === "week") {
    const dow = (d.getDay() + 6) % 7;
    const s = new Date(d); s.setDate(d.getDate() - dow + offset * 7);
    const e = new Date(s); e.setDate(s.getDate() + 6);
    return { start: iso(s), end: iso(e) };
  }
  if (period === "month") {
    const s = new Date(d.getFullYear(), d.getMonth() + offset, 1, 12);
    const e = new Date(d.getFullYear(), d.getMonth() + offset + 1, 0, 12);
    return { start: iso(s), end: iso(e) };
  }
  const y = d.getFullYear() + offset;
  return { start: `${y}-01-01`, end: `${y}-12-31` };
}

export type StatOrder = { client_id: string; order_date: string; status: string; total_minutes: number; credit_used_minutes: number; cheques_due: number; admin_fee_eur: number };

/** Totals for orders in [start, end]; cancelled orders are left out. */
export function summarize(orders: StatOrder[], start: string, end: string) {
  const inRange = orders.filter((o) => o.status !== "cancelled" && o.order_date >= start && o.order_date <= end);
  const clients = new Set(inRange.map((o) => o.client_id));
  const perClient = new Map<string, number>();
  for (const o of inRange) perClient.set(o.client_id, (perClient.get(o.client_id) ?? 0) + 1);
  const cheques = inRange.reduce((s, o) => s + o.cheques_due, 0);
  return {
    orders: inRange.length,
    clients: clients.size,
    returning: [...perClient.values()].filter((n) => n > 1).length,
    cheques,
    minutes: inRange.reduce((s, o) => s + o.total_minutes, 0),
    fees: Math.round(inRange.reduce((s, o) => s + (Number(o.admin_fee_eur) || 0), 0) * 100) / 100,
    avgCheques: inRange.length ? Math.round((cheques / inRange.length) * 10) / 10 : 0,
  };
}

/** Percentage change from previous to current, or null when there is nothing to compare with. */
export function change(current: number, previous: number) {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}
