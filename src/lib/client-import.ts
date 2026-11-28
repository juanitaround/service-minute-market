// Map rows from an uploaded client list to client records. Headers are matched loosely in nl/fr/en.
export type ImportedClient = { full_name: string; phone: string | null; email: string | null; address: string | null; region: string; language: string; opening_credit_minutes: number };

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z]/g, "");
const KEYS: Record<keyof ImportedClient | "cheques", string[]> = {
  full_name: ["naam", "name", "nom", "klant", "client", "volledigenaam", "fullname", "nomcomplet"],
  phone: ["telefoon", "phone", "telephone", "tel", "gsm", "mobile", "gsmnummer"],
  email: ["email", "mail", "emailadres"],
  address: ["adres", "address", "adresse"],
  region: ["regio", "region", "gewest"],
  language: ["taal", "language", "langue"],
  opening_credit_minutes: ["tegoed", "credit", "minuten", "minutes", "tegoedminuten", "creditminutes"],
  cheques: ["cheques", "dienstencheques", "cheque"],
};

function pick(row: Record<string, unknown>, key: keyof typeof KEYS) {
  for (const [h, v] of Object.entries(row)) {
    const n = norm(h);
    if (KEYS[key].some((k) => n === k || n.startsWith(k))) return v == null ? "" : String(v).trim();
  }
  return "";
}

export function mapClientRows(rows: Record<string, unknown>[]): ImportedClient[] {
  const out: ImportedClient[] = [];
  for (const r of rows) {
    const full_name = pick(r, "full_name");
    if (!full_name) continue;
    const reg = norm(pick(r, "region"));
    const lang = norm(pick(r, "language"));
    const minutes = parseFloat(pick(r, "opening_credit_minutes").replace(",", ".")) || 0;
    const cheques = parseFloat(pick(r, "cheques").replace(",", ".")) || 0;
    out.push({
      full_name,
      phone: pick(r, "phone") || null,
      email: pick(r, "email") || null,
      address: pick(r, "address") || null,
      region: reg.startsWith("br") ? "brussels" : "flanders",
      language: lang.startsWith("fr") ? "fr" : lang.startsWith("en") ? "en" : "nl",
      opening_credit_minutes: Math.max(0, Math.round(minutes + cheques * 60)),
    });
  }
  return out;
}
