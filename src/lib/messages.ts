export type Channel = "whatsapp" | "sms" | "email";

export function renderTemplate(tpl: string, vars: Record<string, string>) {
  return tpl.replace(/\{(\w+)\}/g, (m, k: string) => vars[k] ?? m);
}

export function templateBody(t: { body_nl: string; body_fr: string; body_en: string }, lang: string) {
  if (lang === "fr" && t.body_fr) return t.body_fr;
  if (lang === "en" && t.body_en) return t.body_en;
  return t.body_nl;
}

/** Belgian numbers: 0470 12 34 56 -> 32470123456 */
export function normalizePhone(raw: string) {
  let p = raw.replace(/[^\d+]/g, "");
  if (p.startsWith("+")) p = p.slice(1);
  else if (p.startsWith("00")) p = p.slice(2);
  else if (p.startsWith("0")) p = "32" + p.slice(1);
  return p;
}

export function messageLink(channel: Channel, recipient: string, body: string, subject = "") {
  const text = encodeURIComponent(body);
  if (channel === "whatsapp") return `https://wa.me/${normalizePhone(recipient)}?text=${text}`;
  if (channel === "sms") return `sms:+${normalizePhone(recipient)}?body=${text}`;
  return `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${text}`;
}
