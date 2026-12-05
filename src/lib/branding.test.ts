import { describe, expect, it } from "vitest";
import { brandVars, hexHue } from "./branding";

describe("brand palette", () => {
  it("reads the hue of the chosen colours", () => {
    expect(hexHue("#ff0000").h).toBeCloseTo(29.2, 0);
    expect(hexHue("#0000ff").h).toBeCloseTo(264.1, 0);
    expect(hexHue("#808080").c).toBeLessThan(0.02);
  });

  it("derives the whole palette from the two chosen colours", () => {
    const v = brandVars("#22a3b6", "#ba2c17");
    expect(v["--primary"]).toBe("#22a3b6");
    expect(v["--accent"]).toBe("#ba2c17");
    expect(Number(v["--brand-h"])).toBeGreaterThan(190);
    expect(Number(v["--brand-h"])).toBeLessThan(220);
    expect(v["--brand-s"]).toBe("1");
    expect(v["--accent-foreground"]).toBe("#ffffff");
  });

  it("keeps a grey main colour untinted and ignores invalid input", () => {
    expect(brandVars("#777777", "nope")).toMatchObject({ "--brand-s": "0" });
    expect(brandVars("#777777", "nope")["--accent"]).toBeUndefined();
  });
});
