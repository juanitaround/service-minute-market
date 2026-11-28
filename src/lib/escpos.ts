/**
 * Minimal ESC/POS command builder for 80mm thermal receipt printers.
 * Works with Epson TM-series, Star, Xprinter, Bixolon, and the many
 * generic Chinese clones that all speak the same command subset.
 */

const ESC = 0x1b;
const GS = 0x1d;

/** CP858 (Latin-1 + euro) single-byte codes for accented characters we use. */
const CP858: Record<string, number> = {
  "€": 0xd5, "é": 0x82, "è": 0x8a, "ê": 0x88, "ë": 0x89, "à": 0x85, "â": 0x83, "ä": 0x84,
  "ù": 0x97, "û": 0x96, "ü": 0x81, "î": 0x8c, "ï": 0x8b, "ô": 0x93, "ö": 0x94, "ç": 0x87,
  "É": 0x90, "È": 0xd4, "Ê": 0xd2, "À": 0xb7, "Â": 0xb6, "Ä": 0x8e, "Ù": 0xeb, "Ü": 0x9a,
  "Ô": 0xe2, "Ö": 0x99, "Ç": 0x80, "Ï": 0xd8, "Î": 0xd7, "ß": 0xe1, "°": 0xf8, "£": 0x9c,
  "·": 0xfa, "×": 0x9e, "±": 0xf1, "«": 0xae, "»": 0xaf,
};

/** Characters with no code page equivalent get a plain ASCII stand-in. */
const ASCII_FALLBACK: Record<string, string> = {
  "★": "*", "⚠": "!", "–": "-", "—": "-", "’": "'", "‘": "'", "“": '"', "”": '"', "…": "...",
};

function encodeText(text: string): number[] {
  const out: number[] = [];
  for (const ch of text) {
    if (ch === "\n") { out.push(0x0a); continue; }
    const code = ch.codePointAt(0)!;
    if (code < 0x80) { out.push(code); continue; }
    const mapped = CP858[ch];
    if (mapped !== undefined) { out.push(mapped); continue; }
    const fb = ASCII_FALLBACK[ch];
    if (fb) { for (const c of fb) out.push(c.charCodeAt(0)); continue; }
    out.push(0x3f); // '?'
  }
  return out;
}

export type Align = "left" | "center" | "right";

export class EscPos {
  private bytes: number[] = [];
  /** Printable characters per line in normal font (80mm = 48, 58mm = 32). */
  constructor(public readonly cols = 48) {
    this.raw(ESC, 0x40); // initialize
    this.raw(ESC, 0x74, 0x13); // select code page CP858
  }

  raw(...b: number[]) { this.bytes.push(...b); return this; }

  align(a: Align) { return this.raw(ESC, 0x61, a === "center" ? 1 : a === "right" ? 2 : 0); }
  bold(on: boolean) { return this.raw(ESC, 0x45, on ? 1 : 0); }
  underline(on: boolean) { return this.raw(ESC, 0x2d, on ? 1 : 0); }
  /** 1 = normal, 2 = double, 3 = triple (width & height). */
  size(mult: 1 | 2 | 3) {
    const n = (mult - 1) * 0x10 + (mult - 1);
    return this.raw(GS, 0x21, n);
  }

  text(s: string) { this.bytes.push(...encodeText(s)); return this; }
  line(s = "") { return this.text(s).raw(0x0a); }
  feed(n = 1) { return this.raw(ESC, 0x64, n); }

  rule(char = "-") { return this.line(char.repeat(this.cols)); }

  /** Left label + right value on one line, padded with spaces. */
  kv(left: string, right: string) {
    const l = left.slice(0, Math.max(0, this.cols - right.length - 1));
    const pad = Math.max(1, this.cols - l.length - right.length);
    return this.line(l + " ".repeat(pad) + right);
  }

  /** Wraps long text to the printer width. */
  wrap(s: string, indent = 0) {
    const width = this.cols - indent;
    const words = s.split(/\s+/).filter(Boolean);
    let cur = "";
    for (const w of words) {
      if (cur && cur.length + 1 + w.length > width) { this.line(" ".repeat(indent) + cur); cur = w; }
      else cur = cur ? `${cur} ${w}` : w;
    }
    if (cur) this.line(" ".repeat(indent) + cur);
    return this;
  }

  /** Native ESC/POS QR code (model 2). Size 1-16. */
  qr(data: string, moduleSize = 7) {
    const d = encodeText(data);
    const len = d.length + 3;
    this.raw(GS, 0x28, 0x6b, 4, 0, 0x31, 0x41, 0x32, 0x00); // model 2
    this.raw(GS, 0x28, 0x6b, 3, 0, 0x31, 0x43, moduleSize); // module size
    this.raw(GS, 0x28, 0x6b, 3, 0, 0x31, 0x45, 0x31); // error correction L
    this.raw(GS, 0x28, 0x6b, len & 0xff, (len >> 8) & 0xff, 0x31, 0x50, 0x30, ...d); // store
    this.raw(GS, 0x28, 0x6b, 3, 0, 0x31, 0x51, 0x30); // print
    return this;
  }

  cut() { return this.feed(4).raw(GS, 0x56, 0x42, 0x00); }

  build(): Uint8Array { return new Uint8Array(this.bytes); }
}
