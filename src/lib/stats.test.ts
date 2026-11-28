import { describe, it, expect } from "vitest";
import { change, periodRange, summarize } from "./stats";

const o = (client_id: string, order_date: string, cheques_due: number, status = "delivered") => ({ client_id, order_date, status, total_minutes: cheques_due * 60, credit_used_minutes: 0, cheques_due, admin_fee_eur: cheques_due });

describe("stats", () => {
  it("weeks run Monday to Sunday, months and years are calendar ones", () => {
    expect(periodRange("week", "2026-11-28")).toEqual({ start: "2026-11-23", end: "2026-11-29" });
    expect(periodRange("week", "2026-11-28", -1)).toEqual({ start: "2026-11-16", end: "2026-11-22" });
    expect(periodRange("month", "2026-02-10")).toEqual({ start: "2026-02-01", end: "2026-02-28" });
    expect(periodRange("month", "2026-01-10", -1)).toEqual({ start: "2025-12-01", end: "2025-12-31" });
    expect(periodRange("year", "2026-05-01")).toEqual({ start: "2026-01-01", end: "2026-12-31" });
  });
  it("counts each client once per period and skips cancelled orders", () => {
    const s = summarize([o("a", "2026-11-23", 2), o("a", "2026-11-25", 1), o("b", "2026-11-24", 3), o("c", "2026-11-24", 5, "cancelled"), o("d", "2026-11-30", 1)], "2026-11-23", "2026-11-29");
    expect(s.orders).toBe(3);
    expect(s.clients).toBe(2);
    expect(s.returning).toBe(1);
    expect(s.cheques).toBe(6);
    expect(s.fees).toBe(6);
    expect(s.avgCheques).toBe(2);
  });
  it("compares with the previous period", () => {
    expect(change(12, 10)).toBe(20);
    expect(change(5, 0)).toBeNull();
  });
});
