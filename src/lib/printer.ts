/**
 * POS printer transport layer.
 *
 * One API — printBytes(escposBytes) — routed to whatever the counter device
 * supports:
 *   bluetooth : Web Bluetooth (Android / Windows / macOS Chrome & Edge)
 *   usb       : WebUSB (Android / Windows / macOS Chrome & Edge)
 *   network    : LAN printer via WebPRNT (Star/Epson) or a raw ESC/POS bridge
 *   browser   : system print dialog / AirPrint (works everywhere, incl. iPad)
 */

import { nativePrint, nativePrinterAvailable } from "./native-printer";

export type PrinterMode = "browser" | "bluetooth" | "usb" | "network" | "native";

export type NetworkProtocol = "epos" | "webprnt" | "bridge";

export type PrinterSettings = {
  mode: PrinterMode;
  cols: number;
  /** Bluetooth/USB device label, for display only. */
  deviceName?: string | null;
  networkUrl?: string;
  networkProtocol?: NetworkProtocol;
  /** Epson SDK connection target inside the native app (BT:/TCP:/USB:). */
  nativeTarget?: string | null;
  nativeTargetName?: string | null;
  copies: number;
  autoCut: boolean;
};


const STORAGE_KEY = "tc_printer";

export const DEFAULT_PRINTER: PrinterSettings = {
  mode: "browser",
  cols: 48,
  deviceName: null,
  networkUrl: "",
  networkProtocol: "epos",
  nativeTarget: null,
  nativeTargetName: null,
  copies: 1,
  autoCut: true,
};

export function loadPrinter(): PrinterSettings {
  if (typeof window === "undefined") return DEFAULT_PRINTER;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PRINTER;
    return { ...DEFAULT_PRINTER, ...(JSON.parse(raw) as Partial<PrinterSettings>) };
  } catch {
    return DEFAULT_PRINTER;
  }
}

export function savePrinter(s: PrinterSettings) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  window.dispatchEvent(new Event("tc-printer-changed"));
}

export function printerSupport(): Record<PrinterMode, boolean> {
  const nav = typeof navigator !== "undefined" ? (navigator as any) : null;
  return {
    bluetooth: !!nav?.bluetooth,
    usb: !!nav?.usb,
    network: typeof fetch !== "undefined",
    browser: true,
    native: nativePrinterAvailable(),
  };
}


/* ------------------------------- Bluetooth ------------------------------- */

// Service/characteristic UUIDs used by virtually every BLE thermal printer.
const BT_SERVICES = [0x18f0, 0xff00, 0xffe0, "e7810a71-73ae-499d-8c15-faa9aef0c3f2"];

let btChar: any = null;

async function btCharacteristic(requestIfNeeded: boolean): Promise<any> {
  const nav = navigator as any;
  if (!nav.bluetooth) throw new Error("BLUETOOTH_UNSUPPORTED");
  if (btChar?.service?.device?.gatt?.connected) return btChar;

  let device: any = null;
  const known: any[] = nav.bluetooth.getDevices ? await nav.bluetooth.getDevices() : [];
  if (known.length === 1) device = known[0];
  else if (known.length > 1) device = known[known.length - 1];

  if (!device) {
    if (!requestIfNeeded) throw new Error("BLUETOOTH_NOT_PAIRED");
    device = await nav.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: BT_SERVICES,
    });
  }

  const server = await device.gatt.connect();
  const services = await server.getPrimaryServices();
  for (const svc of services) {
    const chars = await svc.getCharacteristics();
    const writable = chars.find((c: any) => c.properties.write || c.properties.writeWithoutResponse);
    if (writable) {
      btChar = writable;
      return btChar;
    }
  }
  throw new Error("BLUETOOTH_NO_WRITE_CHANNEL");
}

export async function pairBluetooth(): Promise<string> {
  const c = await btCharacteristic(true);
  return c.service?.device?.name ?? "Bluetooth printer";
}

async function sendBluetooth(bytes: Uint8Array, allowPrompt: boolean) {
  const c = await btCharacteristic(allowPrompt);
  const chunk = 180; // BLE MTU-safe chunks
  for (let i = 0; i < bytes.length; i += chunk) {
    const slice = bytes.slice(i, i + chunk);
    if (c.writeValueWithoutResponse) await c.writeValueWithoutResponse(slice);
    else await c.writeValue(slice);
    await new Promise((r) => setTimeout(r, 18));
  }
}

/* ---------------------------------- USB ---------------------------------- */

let usbDevice: any = null;

async function usbTarget(requestIfNeeded: boolean) {
  const nav = navigator as any;
  if (!nav.usb) throw new Error("USB_UNSUPPORTED");
  if (!usbDevice) {
    const devices: any[] = await nav.usb.getDevices();
    usbDevice = devices[0] ?? null;
  }
  if (!usbDevice) {
    if (!requestIfNeeded) throw new Error("USB_NOT_PAIRED");
    usbDevice = await nav.usb.requestDevice({ filters: [{ classCode: 7 }, {}] });
  }
  if (!usbDevice.opened) await usbDevice.open();
  const cfg = usbDevice.configuration ?? (await usbDevice.selectConfiguration(1), usbDevice.configuration);
  let iface: any = null;
  let endpoint: any = null;
  for (const i of cfg.interfaces) {
    for (const alt of i.alternates) {
      const ep = alt.endpoints.find((e: any) => e.direction === "out" && e.type === "bulk");
      if (ep) { iface = i; endpoint = ep; break; }
    }
    if (endpoint) break;
  }
  if (!endpoint) throw new Error("USB_NO_ENDPOINT");
  try { await usbDevice.claimInterface(iface.interfaceNumber); } catch { /* already claimed */ }
  return { device: usbDevice, endpointNumber: endpoint.endpointNumber };
}

export async function pairUsb(): Promise<string> {
  const { device } = await usbTarget(true);
  return device.productName || `USB ${device.vendorId}:${device.productId}`;
}

async function sendUsb(bytes: Uint8Array, allowPrompt: boolean) {
  const { device, endpointNumber } = await usbTarget(allowPrompt);
  await device.transferOut(endpointNumber, bytes);
}

/* -------------------------------- Network -------------------------------- */

function toBase64(bytes: Uint8Array) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

/**
 * Accepts a bare IP ("192.168.1.50"), host, or full URL and returns the
 * endpoint for the selected protocol. Epson ePOS-Print devices (TM-m30II/III,
 * TM-T88VI/VII…) expose /cgi-bin/epos/service.cgi.
 */
export function resolvePrinterUrl(raw: string, protocol: NetworkProtocol): string {
  let v = (raw || "").trim();
  if (!v) return "";
  const hasScheme = /^https?:\/\//i.test(v);
  const pageIsHttps = typeof window !== "undefined" && window.location.protocol === "https:";
  if (!hasScheme) v = `${pageIsHttps ? "https" : "http"}://${v}`;
  const u = new URL(v);
  if (u.pathname === "/" || u.pathname === "") {
    if (protocol === "epos") u.pathname = "/cgi-bin/epos/service.cgi";
    else if (protocol === "webprnt") u.pathname = "/StarWebPRNT/SendMessage";
  }
  if (protocol === "epos" && !u.searchParams.get("devid")) {
    u.searchParams.set("devid", "local_printer");
    u.searchParams.set("timeout", "10000");
  }
  return u.toString();
}

/** ePOS-Print error codes → plain-language meaning. */
const EPOS_CODES: Record<string, string> = {
  EPTR_AUTOMATICAL: "Automatic recovery error (cutter jam / head overheat)",
  EPTR_COVER_OPEN: "Cover is open",
  EPTR_CUTTER: "Cutter error — paper jam in the cutter",
  EPTR_MECHANICAL: "Mechanical error",
  EPTR_REC_EMPTY: "Paper end (roll empty or not detected)",
  EPTR_UNRECOVERABLE: "Unrecoverable error — power cycle the printer",
  SchemaError: "Invalid print data (XML schema error)",
  DeviceNotFound: "Device ID not found — check the devid (local_printer)",
  PrintSystemError: "Print system error",
  EX_BADPORT: "Communication error with the printer port",
  EX_TIMEOUT: "Printer timeout — no response",
  JobNotFound: "Print job not found",
  ASB_NO_RESPONSE: "No response from printer (ASB)",
};

/** ePOS ASB status bits (decimal status attribute). */
const ASB_BITS: [number, string][] = [
  [0x00000008, "Printer online (bit clear = offline)"],
  [0x00000020, "Cover open"],
  [0x00000040, "Paper fed by FEED button"],
  [0x00000100, "Waiting for online recovery"],
  [0x00000200, "Paper feed by button"],
  [0x00000800, "Mechanical error"],
  [0x00001000, "Autocutter error"],
  [0x00002000, "Unrecoverable error"],
  [0x00004000, "Auto-recoverable error"],
  [0x00020000, "Paper roll near end"],
  [0x00080000, "Paper roll end (out of paper)"],
  [0x01000000, "Buzzer / drawer state"],
  [0x40000000, "Spooler stopped"],
];

function describeEposStatus(status?: number | null): string[] {
  if (status == null || Number.isNaN(status)) return [];
  const out: string[] = [];
  for (const [mask, label] of ASB_BITS) if (status & mask) out.push(label);
  if (!(status & 0x00000008)) out.push("Offline");
  return out;
}

/** Human-readable diagnostic for an ePOS-Print XML response. */
export function parseEposResponse(xml: string): { ok: boolean; code?: string | undefined; status?: number | undefined; lines: string[] } {
  const success = /success="(true|1)"/i.test(xml);
  const code = xml.match(/code="([^"]*)"/i)?.[1] || undefined;
  const statusRaw = xml.match(/status="(-?\d+)"/i)?.[1];
  const status = statusRaw != null ? Number(statusRaw) : undefined;
  const lines: string[] = [];
  if (code) lines.push(`code=${code}${EPOS_CODES[code] ? ` (${EPOS_CODES[code]})` : ""}`);
  if (status != null) {
    lines.push(`status=${status} / 0x${(status >>> 0).toString(16)}`);
    for (const l of describeEposStatus(status)) lines.push(`• ${l}`);
  }
  return { ok: success, code, status, lines };
}

function diagError(code: string, detail: string) {
  const e = new Error(code) as Error & { detail?: string };
  e.detail = detail;
  return e;
}

async function sendNetwork(bytes: Uint8Array, settings: PrinterSettings) {
  const protocol = settings.networkProtocol ?? "epos";
  const url = resolvePrinterUrl(settings.networkUrl || "", protocol);
  if (!url) throw new Error("NETWORK_NO_URL");

  if (protocol === "epos") {
    // Epson ePOS-Print: raw ESC/POS wrapped as a base64 <command> element.
    const xml =
      `<?xml version="1.0" encoding="utf-8"?>` +
      `<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body>` +
      `<epos-print xmlns="http://www.epson-pos.com/schemas/2011/03/epos-print">` +
      `<command>${toBase64(bytes)}</command>` +
      `</epos-print></s:Body></s:Envelope>`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/xml; charset=utf-8", "SOAPAction": '""' },
      body: xml,
    });
    const body = await res.text().catch(() => "");
    // eslint-disable-next-line no-console
    console.log("[printer] ePOS request URL:", url);
    // eslint-disable-next-line no-console
    console.log("[printer] ePOS HTTP", res.status, res.statusText, "\n", body);
    if (!res.ok) {
      throw diagError(`NETWORK_HTTP_${res.status}`, `HTTP ${res.status} ${res.statusText}\nURL: ${url}\n${body}`);
    }
    const parsed = parseEposResponse(body);
    if (!parsed.ok) {
      throw diagError(
        "EPOS_PRINTER_ERROR",
        [`URL: ${url}`, `HTTP ${res.status}`, ...parsed.lines, "", "Raw response:", body.trim()].join("\n"),
      );
    }
    return;
  }

  if (protocol === "webprnt") {
    const xml =
      `<?xml version="1.0" encoding="utf-8"?><StarWebPrintXml>` +
      `<rawtext>${toBase64(bytes)}</rawtext></StarWebPrintXml>`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/xml; charset=utf-8" },
      body: xml,
    });
    const body = await res.text().catch(() => "");
    // eslint-disable-next-line no-console
    console.log("[printer] WebPRNT HTTP", res.status, "\n", body);
    if (!res.ok) throw diagError(`NETWORK_HTTP_${res.status}`, `HTTP ${res.status}\nURL: ${url}\n${body}`);
    return;
  }

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: bytes as unknown as BodyInit,
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw diagError(`NETWORK_HTTP_${res.status}`, `HTTP ${res.status}\nURL: ${url}\n${body}`);
  }
}


/* --------------------------------- Public -------------------------------- */

export type PrintResult =
  | { ok: true }
  | { ok: false; fallback: boolean; code: string; detail?: string };

/**
 * Sends raw ESC/POS bytes to the configured printer.
 * Returns fallback:true when the caller should use the browser print dialog.
 */
export async function printBytes(
  build: (cols: number) => Uint8Array,
  opts: { allowPrompt?: boolean; settings?: PrinterSettings } = {},
): Promise<PrintResult> {
  const settings = opts.settings ?? loadPrinter();
  if (settings.mode === "browser") return { ok: false, fallback: true, code: "BROWSER_MODE" };

  const bytes = build(settings.cols);
  const copies = Math.max(1, Math.min(3, settings.copies || 1));

  try {
    if (settings.mode === "native") {
      // The native plugin handles copies itself (one connection, N receipts).
      await nativePrint(bytes, settings.nativeTarget || "", copies);
      return { ok: true };
    }
    for (let i = 0; i < copies; i++) {
      if (settings.mode === "bluetooth") await sendBluetooth(bytes, !!opts.allowPrompt);
      else if (settings.mode === "usb") await sendUsb(bytes, !!opts.allowPrompt);
      else await sendNetwork(bytes, settings);
    }
    return { ok: true };

  } catch (e: any) {
    const code = String(e?.message ?? e);
    const detail = typeof e?.detail === "string" ? e.detail : undefined;
    // eslint-disable-next-line no-console
    console.error("[printer] print failed:", code, detail ? `\n${detail}` : "");
    return { ok: false, fallback: false, code, detail };
  }
}


export function printerErrorKey(code: string): string {
  if (code.includes("NATIVE_UNAVAILABLE")) return "printer.errNativeUnavailable";
  if (code.includes("NATIVE_NO_TARGET")) return "printer.errNativeNoTarget";
  if (code.includes("NATIVE_")) return "printer.errNativePrint";
  if (code.includes("UNSUPPORTED")) return "printer.errUnsupported";
  if (code.includes("NOT_PAIRED")) return "printer.errNotPaired";

  if (code.includes("NO_URL")) return "printer.errNoUrl";
  if (code.includes("EPOS_PRINTER_ERROR")) return "printer.errPrinterState";
  if (code.includes("Mixed Content") || code.includes("insecure")) return "printer.errMixedContent";
  if (code.includes("NETWORK_HTTP") || code.includes("Failed to fetch")) return "printer.errNetwork";
  if (code.includes("NotFoundError") || code.includes("cancelled") || code.includes("User cancelled")) return "printer.errCancelled";
  return "printer.errGeneric";
}
