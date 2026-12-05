/**
 * Bridge to the native Epson printer plugin (`EpsonPrinter`) that ships with
 * the Capacitor iPad build of T.C Services.
 *
 * Inside the native app this talks to Epson's official ePOS2 iOS SDK, which
 * can reach the TM-m30III-SL over **Bluetooth**, **Ethernet/Wi-Fi (TCP)** and
 * **USB (Lightning)** — the exact transports iPad browsers are not allowed to use.
 *
 * On the plain website every function below is a no-op, so the web build keeps
 * working unchanged.
 */
import { Capacitor, registerPlugin } from "@capacitor/core";

export type NativeInterface = "bluetooth" | "lan" | "usb";

export type NativeDevice = {
  /** Epson connection target, e.g. `BT:00:01:90:XX:XX:XX` or `TCP:192.168.0.7`. */
  target: string;
  name: string;
  ip?: string | null;
  mac?: string | null;
  iface: NativeInterface;
};

export type NativeStatus = {
  online: boolean;
  coverOpen: boolean;
  paperEmpty: boolean;
  paperNearEnd: boolean;
  raw?: string;
};

interface EpsonPrinterPlugin {
  /** Scans for printers on Bluetooth, the LAN and USB. */
  discover(options?: { timeoutMs?: number; iface?: NativeInterface | "all" }): Promise<{ devices: NativeDevice[] }>;
  /** Sends raw ESC/POS bytes (base64) to a discovered target. */
  print(options: { target: string; dataBase64: string; copies?: number; timeoutMs?: number }): Promise<{ ok: boolean }>;
  status(options: { target: string }): Promise<NativeStatus>;
}

const EpsonPrinter = registerPlugin<EpsonPrinterPlugin>("EpsonPrinter");

/** True when running inside the Capacitor native shell (iPad app). */
export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/** True when the native Epson SDK plugin is present and usable. */
export function nativePrinterAvailable(): boolean {
  try {
    // Custom local iOS plugins can be registered by the native bridge after
    // the remote web bundle has started. `isPluginAvailable()` may therefore
    // briefly return false and leave the printer mode permanently disabled in
    // React, even though the plugin is compiled into the app. On native iOS we
    // enable the mode and let the actual plugin call report a precise error if
    // registration is genuinely missing.
    return isNativeApp();
  } catch {
    return false;
  }
}

export async function discoverNativePrinters(iface: NativeInterface | "all" = "all"): Promise<NativeDevice[]> {
  if (!nativePrinterAvailable()) throw new Error("NATIVE_UNAVAILABLE");
  const res = await EpsonPrinter.discover({ timeoutMs: 8000, iface });
  return res?.devices ?? [];
}

export async function nativePrinterStatus(target: string): Promise<NativeStatus> {
  if (!nativePrinterAvailable()) throw new Error("NATIVE_UNAVAILABLE");
  return EpsonPrinter.status({ target });
}

function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

export async function nativePrint(bytes: Uint8Array, target: string, copies = 1): Promise<void> {
  if (!nativePrinterAvailable()) throw new Error("NATIVE_UNAVAILABLE");
  if (!target) throw new Error("NATIVE_NO_TARGET");
  const res = await EpsonPrinter.print({ target, dataBase64: toBase64(bytes), copies, timeoutMs: 10000 });
  if (!res?.ok) throw new Error("NATIVE_PRINT_FAILED");
}
