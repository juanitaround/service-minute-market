import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { nl, type Dict } from "./nl";
import { fr } from "./fr";
import { en } from "./en";
import { es } from "./es";
import { dar } from "./dar";

export type UiLang = "nl" | "fr" | "en" | "es" | "dar";
export type ClientLang = "nl" | "fr" | "en";
export type TKey = keyof Dict;

export const UI_LANGS: { code: UiLang; label: string; staffOnly?: boolean; html: string; locale: string; rtl?: boolean }[] = [
  { code: "nl", label: "Nederlands", html: "nl", locale: "nl-BE" },
  { code: "fr", label: "Français", html: "fr", locale: "fr-BE" },
  { code: "en", label: "English", html: "en", locale: "en-GB" },
  { code: "es", label: "Español", html: "es", locale: "es-ES", staffOnly: true },
  { code: "dar", label: "الدارجة", html: "ary", locale: "ar-MA", rtl: true, staffOnly: true },
];
export const CLIENT_LANGS: { code: ClientLang; label: string }[] = [
  { code: "nl", label: "Nederlands" },
  { code: "fr", label: "Français" },
  { code: "en", label: "English" },
];

const DICTS: Record<UiLang, Dict> = { nl, fr, en, es, dar };
const STORAGE_KEY = "tc_lang";

export function translate(lang: UiLang, key: TKey, vars?: Record<string, string | number>) {
  let s = DICTS[lang][key] ?? nl[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

type Ctx = { lang: UiLang; setLang: (l: UiLang) => void; t: (key: TKey, vars?: Record<string, string | number>) => string; locale: string };
const I18nCtx = createContext<Ctx | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<UiLang>("nl");
  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY) as UiLang | null;
    if (saved && saved in DICTS) setLangState(saved);
  }, []);
  useEffect(() => {
    const meta = UI_LANGS.find((l) => l.code === lang);
    document.documentElement.lang = meta?.html ?? "nl";
    document.documentElement.dir = meta?.rtl ? "rtl" : "ltr";
  }, [lang]);
  const setLang = useCallback((l: UiLang) => {
    window.localStorage.setItem(STORAGE_KEY, l);
    setLangState(l);
  }, []);
  const value = useMemo<Ctx>(() => ({
    lang,
    setLang,
    t: (key, vars) => translate(lang, key, vars),
    locale: UI_LANGS.find((l) => l.code === lang)?.locale ?? "nl-BE",
  }), [lang, setLang]);
  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>;
}

export function useT() {
  const ctx = useContext(I18nCtx);
  if (!ctx) throw new Error("useT outside I18nProvider");
  return ctx;
}
