import { describe, it, expect } from "vitest";
import { mapClientRows } from "./client-import";

describe("client import", () => {
  it("reads Dutch headers, region and credit in minutes", () => {
    const [c] = mapClientRows([{ Naam: "An Peeters", Telefoon: "0470", Regio: "Brussel", "Tegoed (minuten)": "45" }]);
    expect(c).toMatchObject({ full_name: "An Peeters", phone: "0470", region: "brussels", opening_credit_minutes: 45 });
  });
  it("turns cheques into minutes (1 cheque = 60 min) and skips rows without a name", () => {
    const r = mapClientRows([{ Nom: "Marie", Chèques: "2" }, { Nom: "" }]);
    expect(r).toHaveLength(1);
    expect(r[0]?.opening_credit_minutes).toBe(120);
    expect(r[0]?.region).toBe("flanders");
  });
});
