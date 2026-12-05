/** Picks black or white text for a hex background colour. */
export function contrastText(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "#ffffff";
  const n = parseInt(m[1]!, 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? "#111111" : "#ffffff";
}

export function isHex(v: string) {
  return /^#[0-9a-f]{6}$/i.test(v.trim());
}

/** Hue (0-360) and chroma of a hex colour in OKLCH, used to tint the rest of the palette. */
export function hexHue(hex: string): { h: number; c: number } {
  const n = parseInt(hex.trim().slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const h = (Math.atan2(B, A) * 180) / Math.PI;
  return { h: Math.round(((h + 360) % 360) * 10) / 10, c: Math.sqrt(A * A + B * B) };
}

/**
 * CSS variables for the two admin-chosen colours. Everything else in
 * src/styles.css (sidebar, text, borders, status colours, charts) is derived
 * from these, so no other colour family is left on screen.
 */
export function brandVars(primary: string, accent: string): Record<string, string> {
  const v: Record<string, string> = {};
  if (isHex(primary)) {
    const { h, c } = hexHue(primary);
    v["--primary"] = primary.trim();
    v["--primary-foreground"] = contrastText(primary);
    v["--brand-h"] = String(h);
    v["--brand-s"] = c < 0.02 ? "0" : "1";
  }
  if (isHex(accent)) {
    v["--accent"] = accent.trim();
    v["--accent-foreground"] = contrastText(accent);
    v["--accent-h"] = String(hexHue(accent).h);
  }
  return v;
}

export const BRAND_CACHE_KEY = "tc_brand_vars";

/** Runs before first paint (see __root.tsx) so the saved colours show without a flash, also on the sign-in page. */
export const BRAND_BOOT_SCRIPT = `try{var v=JSON.parse(localStorage.getItem("${BRAND_CACHE_KEY}")||"{}");for(var k in v)if(/^--[a-z-]+$/.test(k)&&/^[#0-9a-zA-Z.]+$/.test(v[k]))document.documentElement.style.setProperty(k,v[k])}catch(e){}`;

/** Applies the admin-chosen colours to the whole app (also dialogs and menus). */
export function applyBrandColors(primary: string, accent: string, remember = true) {
  if (typeof document === "undefined") return;
  const vars = brandVars(primary, accent);
  for (const [k, val] of Object.entries(vars)) document.documentElement.style.setProperty(k, val);
  if (remember) {
    try { window.localStorage.setItem(BRAND_CACHE_KEY, JSON.stringify(vars)); } catch { /* private mode */ }
  }
}
