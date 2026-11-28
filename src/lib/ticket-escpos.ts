import { EscPos } from "@/lib/escpos";

/** Small self-test slip used by the printer settings screen. */
export function buildTestTicket(cols: number, autoCut: boolean): Uint8Array {
  const d = new EscPos(cols);
  d.align("center").bold(true).size(2).line("T.C Services").size(1).bold(false);
  d.line("TEST / TESTPRINT").rule("=");
  d.align("left").kv("Kolommen / Colonnes", String(cols));
  d.kv("Accents", "éèêëàçüöï €");
  d.rule();
  d.align("center").qr("TC-TEST", cols >= 48 ? 7 : 5).line();
  d.line("OK").feed(1);
  if (autoCut) d.cut(); else d.feed(4);
  return d.build();
}
