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
