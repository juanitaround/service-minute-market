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

/** Applies the admin-chosen colours to the whole app (also dialogs and menus). */
export function applyBrandColors(primary: string, accent: string) {
  if (typeof document === "undefined") return;
  const s = document.documentElement.style;
  if (isHex(primary)) {
    s.setProperty("--primary", primary);
    s.setProperty("--primary-foreground", contrastText(primary));
    s.setProperty("--ring", primary);
  }
  if (isHex(accent)) {
    s.setProperty("--sidebar-primary", accent);
    s.setProperty("--sidebar-primary-foreground", contrastText(accent));
    s.setProperty("--accent", accent);
    s.setProperty("--accent-foreground", contrastText(accent));
  }
}
