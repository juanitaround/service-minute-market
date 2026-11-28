import type { ClientLang, TKey } from "@/lib/i18n";

export function fmtMinutes(min: number, t: (k: TKey) => string) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} ${t("units.min")}`;
  return m === 0 ? `${h} ${t("units.h")}` : `${h} ${t("units.h")} ${m} ${t("units.min")}`;
}

export function fmtDate(d: string | null | undefined, locale: string) {
  if (!d) return "—";
  const date = new Date(d.length === 10 ? `${d}T12:00:00` : d);
  return date.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function fmtEur(n: number, locale: string) {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(n);
}

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function articleName(a: { name_nl: string; name_fr: string; name_en: string }, lang: string) {
  if (lang === "fr" && a.name_fr) return a.name_fr;
  if (lang === "en" && a.name_en) return a.name_en;
  return a.name_nl;
}

export const CLIENT_LOCALE: Record<ClientLang, string> = { nl: "nl-BE", fr: "fr-BE", en: "en-GB" };
export const STATUSES = ["received", "in_progress", "ready", "delivered", "cancelled"] as const;
export type OrderStatus = (typeof STATUSES)[number];
