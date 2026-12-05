import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ native: false, print: vi.fn(async (_o: unknown) => ({ ok: true })) }));
vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => state.native },
  registerPlugin: () => ({ print: state.print, discover: vi.fn(), status: vi.fn() }),
}));

import { nativePrint, nativePrinterAvailable } from "./native-printer";

describe("native Epson printer bridge", () => {
  beforeEach(() => { state.native = false; state.print.mockClear(); });

  it("stays off on the plain website", async () => {
    expect(nativePrinterAvailable()).toBe(false);
    await expect(nativePrint(new Uint8Array([1]), "BT:00:01:90:AA:BB:CC")).rejects.toThrow("NATIVE_UNAVAILABLE");
    expect(state.print).not.toHaveBeenCalled();
  });

  it("sends the ticket bytes to the chosen printer inside the app", async () => {
    state.native = true;
    await nativePrint(new Uint8Array([0x1b, 0x40, 0x41]), "BT:00:01:90:AA:BB:CC", 2);
    expect(state.print).toHaveBeenCalledWith({ target: "BT:00:01:90:AA:BB:CC", dataBase64: "G0BB", copies: 2, timeoutMs: 10000 });
  });

  it("refuses to print when no printer was chosen", async () => {
    state.native = true;
    await expect(nativePrint(new Uint8Array([1]), "")).rejects.toThrow("NATIVE_NO_TARGET");
  });
});
