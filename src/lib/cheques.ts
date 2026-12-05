// Pricing rules: everything is counted in minutes; 1 dienstencheque = 60 minutes.
export const MINUTES_PER_CHEQUE = 60;

export type Promo = { discount_type: string; discount_value: number; starts_on: string; ends_on: string; active: boolean };
export type Rate = { valid_from: string; value_eur: number };

/** Minutes for one line. Quantity may be a decimal for items counted per kg or m² (e.g. 2.5 kg × 20 min = 50). */
export function lineMinutes(minutesPerUnit: number, quantity: number) {
  return Math.round(Math.max(0, Math.round(minutesPerUnit)) * Math.max(0, Number(quantity) || 0));
}

export const UNITS = ["piece", "kg", "m2"] as const;
export type Unit = (typeof UNITS)[number];

export function sumMinutes(items: { minutes_per_unit: number; quantity: number }[]) {
  return items.reduce((s, i) => s + lineMinutes(i.minutes_per_unit, i.quantity), 0);
}

export function promoValidOn(p: Promo, date: string) {
  return p.active && p.starts_on <= date && p.ends_on >= date;
}

export function discountMinutes(gross: number, promo: Pick<Promo, "discount_type" | "discount_value"> | null | undefined) {
  if (!promo || gross <= 0) return 0;
  const v = Number(promo.discount_value) || 0;
  if (promo.discount_type === "percent") return Math.min(gross, Math.round((gross * Math.min(v, 100)) / 100));
  return Math.min(gross, Math.round(v));
}

/** Exact number of cheques for a number of minutes (e.g. 90 min = 1.5). */
export function exactCheques(minutes: number) {
  return Math.round((minutes / MINUTES_PER_CHEQUE) * 100) / 100;
}

/** Whole cheques the client hands over: rounded up, since a cheque cannot be split. */
export function chequesDue(minutes: number) {
  return minutes <= 0 ? 0 : Math.ceil(minutes / MINUTES_PER_CHEQUE);
}

/** The rate whose valid_from is the latest one on or before the date. */
export function rateOn(rates: Rate[], date: string): Rate | null {
  let best: Rate | null = null;
  for (const r of rates) if (r.valid_from <= date && (!best || r.valid_from > best.valid_from)) best = r;
  return best;
}

export function euroValue(minutes: number, rate: Rate | null) {
  if (!rate) return 0;
  return Math.round(exactCheques(minutes) * Number(rate.value_eur) * 100) / 100;
}

/**
 * Client pays whole cheques. Saved credit minutes are used first; the unused part of
 * the last cheque becomes new credit for the next order.
 */
export function settleCredit(netMinutes: number, availableCredit: number) {
  const used = Math.max(0, Math.min(Math.max(0, availableCredit), netMinutes));
  const remaining = netMinutes - used;
  const cheques = chequesDue(remaining);
  const added = cheques * MINUTES_PER_CHEQUE - remaining;
  return { used, remaining, cheques, added };
}

export function orderTotals(items: { minutes_per_unit: number; quantity: number }[], promo: Promo | null | undefined, availableCredit = 0) {
  const gross = sumMinutes(items);
  const discount = discountMinutes(gross, promo);
  const net = gross - discount;
  const c = settleCredit(net, availableCredit);
  return { gross, discount, net, creditUsed: c.used, toPay: c.remaining, cheques: c.cheques, creditAdded: c.added, exact: exactCheques(c.remaining) };
}

/** Administrative cost the client pays in euro: a fixed amount per whole cheque. */
export function adminFee(cheques: number, perCheque: number) {
  return Math.round(Math.max(0, cheques) * Math.max(0, Number(perCheque) || 0) * 100) / 100;
}

/** Sum admin fees per payment method for orders that are not cancelled. */
export function feesByMethod(orders: { admin_fee_eur: number; payment_method: string | null; status: string }[]) {
  const r = { bancontact: 0, cash: 0, none: 0, total: 0 };
  for (const o of orders) {
    if (o.status === "cancelled") continue;
    const v = Number(o.admin_fee_eur) || 0;
    const k = o.payment_method === "bancontact" || o.payment_method === "cash" ? o.payment_method : "none";
    r[k] = Math.round((r[k] + v) * 100) / 100;
    r.total = Math.round((r.total + v) * 100) / 100;
  }
  return r;
}

/**
 * Daily cash closing. Expected cash = cash left in the drawer from the previous closing + cash admin fees of the day.
 * The admin-chosen float stays at the front; the rest is handed to the boss.
 */
export function cashClosing(openingFloat: number, cashIn: number, floatToKeep: number, counted?: number) {
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const expected = r2(Math.max(0, openingFloat) + Math.max(0, cashIn));
  const base = counted === undefined ? expected : Math.max(0, counted);
  const keep = r2(Math.min(Math.max(0, floatToKeep), base));
  return { expected, keep, remove: r2(base - keep), difference: counted === undefined ? 0 : r2(base - expected) };
}

/** The admin fee is paid at pick-up: keep the day it was first paid, clear it when no method is chosen. */
export function feePaidOn(method: string | null | undefined, previous: string | null | undefined, todayDate: string) {
  return method ? (previous ?? todayDate) : null;
}

type FeeOrder = { admin_fee_eur: number; payment_method: string | null; status: string; fee_paid_on: string | null };

/** Admin fees received on a day, per method — counted on the day they were paid, not the day the order came in. */
export function feesOnDay(orders: FeeOrder[], day: string) {
  return feesByMethod(orders.filter((o) => !!o.payment_method && o.fee_paid_on === day));
}

/** Admin fees of open orders that have not been paid yet. */
export function feesOutstanding(orders: FeeOrder[]) {
  return feesByMethod(orders.filter((o) => !o.payment_method)).none;
}

/** Splits minutes over n people in whole minutes; the first ones get the leftover minute. */
export function splitEvenly(total: number, n: number): number[] {
  if (n <= 0) return [];
  const t = Math.max(0, Math.round(total));
  const base = Math.floor(t / n);
  const rest = t - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < rest ? 1 : 0));
}

/**
 * Minutes each team member did on an order. Entered minutes are used as they are (uneven split);
 * when nobody has minutes entered, the order's minutes are split evenly over everyone involved.
 */
export function workShares<T extends { minutes: number }>(total: number, rows: T[]): (T & { share: number })[] {
  const entered = rows.reduce((s, r) => s + Math.max(0, Number(r.minutes) || 0), 0);
  if (entered > 0) return rows.map((r) => ({ ...r, share: Math.max(0, Math.round(Number(r.minutes) || 0)) }));
  const even = splitEvenly(total, rows.length);
  return rows.map((r, i) => ({ ...r, share: even[i] ?? 0 }));
}

/** Euro notes and coins, in cents, biggest first. */
export const CASH_UNITS = [20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50, 20, 10, 5, 2, 1] as const;

/** Total euro for counted notes and coins: { "2000": 3 } = three €20 notes = 60. */
export function countCash(counts: Record<string, number>) {
  let cents = 0;
  for (const u of CASH_UNITS) cents += u * Math.max(0, Math.floor(Number(counts[String(u)]) || 0));
  return cents / 100;
}
