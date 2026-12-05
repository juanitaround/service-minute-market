import { describe, it, expect } from "vitest";
import { countCash, feePaidOn, feesOnDay, feesOutstanding, splitEvenly, workShares, cashClosing, lineMinutes, adminFee, feesByMethod, settleCredit, chequesDue, discountMinutes, euroValue, exactCheques, orderTotals, promoValidOn, rateOn } from "./cheques";

const rates = [{ valid_from: "2000-01-01", value_eur: 10 }, { valid_from: "2027-01-01", value_eur: 12 }];

describe("dienstencheque rules", () => {
  it("1 cheque = 60 minutes", () => {
    expect(exactCheques(60)).toBe(1);
    expect(exactCheques(90)).toBe(1.5);
    expect(chequesDue(60)).toBe(1);
    expect(chequesDue(61)).toBe(2);
  });
  it("cheque is worth €10 in 2026 and €12 from January 2027", () => {
    expect(rateOn(rates, "2026-12-31")?.value_eur).toBe(10);
    expect(rateOn(rates, "2027-01-01")?.value_eur).toBe(12);
    expect(euroValue(60, rateOn(rates, "2026-11-28"))).toBe(10);
    expect(euroValue(120, rateOn(rates, "2027-02-01"))).toBe(24);
  });
  it("applies percent and free-minute promotions without going below zero", () => {
    expect(discountMinutes(100, { discount_type: "percent", discount_value: 10 })).toBe(10);
    expect(discountMinutes(30, { discount_type: "minutes", discount_value: 60 })).toBe(30);
  });
  it("promotion only counts between its dates", () => {
    const p = { discount_type: "percent", discount_value: 10, starts_on: "2026-12-01", ends_on: "2026-12-31", active: true };
    expect(promoValidOn(p, "2026-11-30")).toBe(false);
    expect(promoValidOn(p, "2026-12-15")).toBe(true);
  });
  it("totals an order from item minutes", () => {
    const t = orderTotals([{ minutes_per_unit: 5, quantity: 10 }, { minutes_per_unit: 12, quantity: 1 }], null);
    expect(t).toMatchObject({ gross: 62, discount: 0, net: 62, cheques: 2 });
  });
  it("75 minutes = 2 cheques and 45 minutes saved as credit", () => {
    expect(settleCredit(75, 0)).toEqual({ used: 0, remaining: 75, cheques: 2, added: 45 });
  });
  it("saved credit is used first on the next order", () => {
    expect(settleCredit(60, 45)).toEqual({ used: 45, remaining: 15, cheques: 1, added: 45 });
    expect(settleCredit(30, 45)).toEqual({ used: 30, remaining: 0, cheques: 0, added: 0 });
  });
});

describe("administrative costs", () => {
  it("charges €1 per cheque", () => {
    expect(adminFee(2, 1)).toBe(2);
    expect(adminFee(0, 1)).toBe(0);
  });
  it("totals fees per payment method and skips cancelled orders", () => {
    const r = feesByMethod([
      { admin_fee_eur: 2, payment_method: "cash", status: "received" },
      { admin_fee_eur: 3, payment_method: "bancontact", status: "ready" },
      { admin_fee_eur: 1, payment_method: "cash", status: "cancelled" },
      { admin_fee_eur: 1, payment_method: null, status: "received" },
    ]);
    expect(r).toEqual({ bancontact: 3, cash: 2, none: 1, total: 6 });
  });
  it("counts kg and m² items with decimal amounts", () => {
    expect(lineMinutes(20, 2.5)).toBe(50);
    expect(lineMinutes(30, 1.25)).toBe(38);
  });
  it("cash closing: expected = start cash + cash fees, keep the float, hand over the rest", () => {
    expect(cashClosing(50, 32, 50)).toEqual({ expected: 82, keep: 50, remove: 32, difference: 0 });
    expect(cashClosing(50, 32, 50, 80)).toEqual({ expected: 82, keep: 50, remove: 30, difference: -2 });
    expect(cashClosing(0, 20, 50).keep).toBe(20);
  });
  it("the amount that stays in the register can be chosen at closing", () => {
    expect(cashClosing(50, 32, 20, 82)).toEqual({ expected: 82, keep: 20, remove: 62, difference: 0 });
  });
  it("counts notes and coins in the cash register", () => {
    expect(countCash({ "2000": 3, "500": 1, "200": 2, "50": 1, "5": 1 })).toBe(69.55);
    expect(countCash({})).toBe(0);
  });
  it("admin fee counts on the day it is paid (at pick-up), not the day the order came in", () => {
    const o = [
      { admin_fee_eur: 3, payment_method: "cash", status: "delivered", fee_paid_on: "2026-12-05" },
      { admin_fee_eur: 2, payment_method: "bancontact", status: "delivered", fee_paid_on: "2026-12-05" },
      { admin_fee_eur: 4, payment_method: "cash", status: "delivered", fee_paid_on: "2026-12-04" },
      { admin_fee_eur: 5, payment_method: null, status: "ready", fee_paid_on: null },
      { admin_fee_eur: 9, payment_method: null, status: "cancelled", fee_paid_on: null },
    ];
    expect(feesOnDay(o, "2026-12-05")).toEqual({ bancontact: 2, cash: 3, none: 0, total: 5 });
    expect(feesOutstanding(o)).toBe(5);
    expect(feePaidOn("cash", null, "2026-12-05")).toBe("2026-12-05");
    expect(feePaidOn("bancontact", "2026-12-01", "2026-12-05")).toBe("2026-12-01");
    expect(feePaidOn(null, "2026-12-01", "2026-12-05")).toBeNull();
  });
  it("splits an order's minutes between team members, evenly or unevenly", () => {
    expect(splitEvenly(125, 2)).toEqual([63, 62]);
    expect(workShares(120, [{ minutes: 0 }]).map((r) => r.share)).toEqual([120]);
    expect(workShares(120, [{ minutes: 0 }, { minutes: 0 }]).map((r) => r.share)).toEqual([60, 60]);
    expect(workShares(120, [{ minutes: 90 }, { minutes: 30 }]).map((r) => r.share)).toEqual([90, 30]);
    expect(workShares(120, [])).toEqual([]);
  });
});
