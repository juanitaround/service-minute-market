/**
 * Native (Epson SDK) printer bridge. This project has no native app shell yet,
 * so every function reports "unavailable" and the web transports are used instead.
 */
export type NativeInterface = "bluetooth" | "lan" | "usb";
export type NativeDevice = { target: string; name: string; ip?: string | null; mac?: string | null; iface: NativeInterface };
export type NativeStatus = { online: boolean; coverOpen: boolean; paperEmpty: boolean; paperNearEnd: boolean; raw?: string };

export function isNativeApp(): boolean { return false; }
export function nativePrinterAvailable(): boolean { return false; }
export async function discoverNativePrinters(_iface: NativeInterface | "all" = "all"): Promise<NativeDevice[]> { throw new Error("NATIVE_UNAVAILABLE"); }
export async function nativePrinterStatus(_target: string): Promise<NativeStatus> { throw new Error("NATIVE_UNAVAILABLE"); }
export async function nativePrint(_bytes: Uint8Array, _target: string, _copies = 1): Promise<void> { throw new Error("NATIVE_UNAVAILABLE"); }
