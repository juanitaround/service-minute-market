import { useEffect, useState } from "react";
import { usePrinterT } from "@/lib/printer-i18n";
import { Printer, Bluetooth, Usb, Wifi, Monitor, Loader2, Copy, Smartphone, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  loadPrinter, savePrinter, printerSupport, pairBluetooth, pairUsb, printBytes,
  printerErrorKey, DEFAULT_PRINTER, type PrinterSettings, type PrinterMode,
} from "@/lib/printer";
import { discoverNativePrinters, nativePrinterStatus, type NativeDevice, type NativeInterface } from "@/lib/native-printer";
import { buildTestTicket } from "@/lib/ticket-escpos";

const MODES: { value: PrinterMode; icon: typeof Printer }[] = [
  { value: "native", icon: Smartphone },
  { value: "browser", icon: Monitor },
  { value: "bluetooth", icon: Bluetooth },
  { value: "usb", icon: Usb },
  { value: "network", icon: Wifi },
];


export function PrinterSettingsDialog({ trigger }: { trigger?: React.ReactNode }) {
  const { t } = usePrinterT();
  const [open, setOpen] = useState(false);
  const [s, setS] = useState<PrinterSettings>(DEFAULT_PRINTER);
  const [busy, setBusy] = useState<null | "pair" | "test" | "scan" | "status">(null);
  const [diag, setDiag] = useState<string | null>(null);
  const [devices, setDevices] = useState<NativeDevice[]>([]);
  const [scanIface, setScanIface] = useState<NativeInterface | "all">("all");


  const support = printerSupport();

  useEffect(() => {
    if (open) setS(loadPrinter());
  }, [open]);

  const update = (patch: Partial<PrinterSettings>) => {
    const next = { ...s, ...patch };
    setS(next);
    savePrinter(next);
  };
  const scanNative = async (iface: NativeInterface | "all" = scanIface) => {
    setBusy("scan");
    try {
      const found = await discoverNativePrinters(iface);
      setDevices(found);
      if (found.length === 0) toast.info(t("printer.nativeNone"));
      else if (found.length === 1) {
        const f0 = found[0]!;
        update({ nativeTarget: f0.target, nativeTargetName: f0.name });
        toast.success(t("printer.paired", { name: f0.name }));
      }
    } catch (e: any) {
      toast.error(t(printerErrorKey(String(e?.message ?? e))));
    } finally {
      setBusy(null);
    }
  };

  const checkNativeStatus = async () => {
    setBusy("status");
    setDiag(null);
    try {
      const st = await nativePrinterStatus((s.nativeTarget || "").trim());
      setDiag(JSON.stringify(st, null, 2));
      toast.info(st.raw ?? (st.online ? "online" : "offline"));
    } catch (e: any) {
      const code = String(e?.message ?? e);
      setDiag([code, e?.detail, e?.errorMessage].filter(Boolean).join("\n"));
      toast.error(t(printerErrorKey(code)), { description: code });
    } finally {
      setBusy(null);
    }
  };




  const pair = async () => {
    setBusy("pair");
    try {
      const name = s.mode === "bluetooth" ? await pairBluetooth() : await pairUsb();
      update({ deviceName: name });
      toast.success(t("printer.paired", { name }));
    } catch (e: any) {
      toast.error(t(printerErrorKey(String(e?.message ?? e))));
    } finally {
      setBusy(null);
    }
  };

  const test = async () => {
    setBusy("test");
    setDiag(null);
    try {
      const res = await printBytes((cols) => buildTestTicket(cols, s.autoCut), { allowPrompt: true, settings: s });
      if (res.ok) toast.success(t("printer.testSent"));
      else if (res.fallback) toast.info(t("printer.browserModeHint"));
      else {
        toast.error(t(printerErrorKey(res.code)), { description: res.code });
        setDiag([res.code, res.detail].filter(Boolean).join("\n"));
      }
    } finally {
      setBusy(null);
    }
  };


  const needsPairing = s.mode === "bluetooth" || s.mode === "usb";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="ghost" size="sm" className="w-full justify-start h-10">
            <Printer className="w-4 h-4 mr-2" /> {t("printer.title")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("printer.title")}</DialogTitle>
          <DialogDescription>{t("printer.subtitle")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {MODES.map(({ value, icon: Icon }) => {
              const disabled = !support[value];
              const active = s.mode === value;
              return (
                <button
                  key={value}
                  type="button"
                  disabled={disabled}
                  onClick={() => update({ mode: value })}
                  className={`rounded-lg border p-3 text-left transition ${
                    active ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-accent"
                  } ${disabled ? "opacity-40 cursor-not-allowed" : ""}`}
                >
                  <Icon className="w-4 h-4 mb-1 text-muted-foreground" />
                  <div className="text-sm font-medium">{t(`printer.mode.${value}`)}</div>
                  <div className="text-xs text-muted-foreground">
                    {disabled ? t("printer.notAvailableHere") : t(`printer.modeHint.${value}`)}
                  </div>
                </button>
              );
            })}
          </div>

          {s.mode === "native" && (
            <div className="rounded-lg border p-3 space-y-3">
              <div className="text-sm">
                {s.nativeTargetName ? (
                  <>
                    <span className="font-medium">{s.nativeTargetName}</span>
                    <div className="text-xs text-muted-foreground break-all">{s.nativeTarget}</div>
                  </>
                ) : (
                  <span className="text-muted-foreground">{t("printer.noDevice")}</span>
                )}
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {(["all", "bluetooth", "lan", "usb"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setScanIface(v)}
                    className={`rounded-md border px-2 py-1.5 text-xs transition ${
                      scanIface === v ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-accent"
                    }`}
                  >
                    {t(`printer.iface.${v}`)}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={() => scanNative()} disabled={busy === "scan"}>
                  {busy === "scan" ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4 mr-2" />
                  )}
                  {t("printer.nativeScan")}
                </Button>
                <Button variant="outline" size="sm" onClick={checkNativeStatus} disabled={busy === "status"}>
                  {busy === "status" ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  {t("printer.nativeStatus")}
                </Button>
              </div>

              {devices.length > 0 && (
                <div className="space-y-1">
                  {devices.map((d) => (
                    <button
                      key={d.target}
                      type="button"
                      onClick={() => update({ nativeTarget: d.target, nativeTargetName: d.name })}
                      className={`w-full rounded-md border p-2 text-left text-sm transition ${
                        s.nativeTarget === d.target ? "border-primary bg-primary/5" : "hover:bg-accent"
                      }`}
                    >
                      <div className="font-medium">{d.name}</div>
                      <div className="text-xs text-muted-foreground break-all">
                        {t(`printer.iface.${d.iface}`)} · {d.ip || d.mac || d.target}
                      </div>
                    </button>
                  ))}
                </div>
              )}
              <div className="space-y-1.5">
                <Label>{t("printer.nativeManual")}</Label>
                <Input
                  value={s.nativeTarget ?? ""}
                  onChange={(e) =>
                    update({
                      nativeTarget: e.target.value.trim(),
                      nativeTargetName: e.target.value.trim() || null,
                    })
                  }
                  placeholder="BT:00:01:90:AA:BB:CC"
                />
                <p className="text-xs text-muted-foreground">{t("printer.nativeManualHint")}</p>
              </div>
              <p className="text-xs text-muted-foreground">{t("printer.nativeHint")}</p>
            </div>
          )}

          {needsPairing && (
            <div className="rounded-lg border p-3 space-y-2">
              <div className="text-sm">
                {s.deviceName ? (
                  <span className="font-medium">{s.deviceName}</span>
                ) : (
                  <span className="text-muted-foreground">{t("printer.noDevice")}</span>
                )}
              </div>
              <Button variant="secondary" size="sm" onClick={pair} disabled={busy === "pair"}>
                {busy === "pair" && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {t("printer.pair")}
              </Button>
            </div>
          )}

          {!support.native && (!support.bluetooth || !support.usb) && (
            <p className="text-xs text-muted-foreground">{t("printer.ipadHint")}</p>
          )}

          {s.mode === "network" && (

            <div className="rounded-lg border p-3 space-y-3">
              <div className="space-y-1.5">
                <Label>{t("printer.protocol")}</Label>
                <Select
                  value={s.networkProtocol ?? "epos"}
                  onValueChange={(v) => update({ networkProtocol: v as any })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="epos">Epson ePOS-Print (TM-m30 / TM-T88)</SelectItem>
                    <SelectItem value="webprnt">WebPRNT (Star)</SelectItem>
                    <SelectItem value="bridge">{t("printer.bridge")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t("printer.url")}</Label>
                <Input
                  value={s.networkUrl ?? ""}
                  onChange={(e) => update({ networkUrl: e.target.value })}
                  placeholder={
                    (s.networkProtocol ?? "epos") === "epos"
                      ? "192.168.1.50"
                      : (s.networkProtocol === "webprnt"
                          ? "http://192.168.1.50/StarWebPRNT/SendMessage"
                          : "http://192.168.1.50:8080/print")
                  }
                />
                <p className="text-xs text-muted-foreground">
                  {(s.networkProtocol ?? "epos") === "epos" ? t("printer.eposHint") : t("printer.urlHint")}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>{t("printer.width")}</Label>
              <Select value={String(s.cols)} onValueChange={(v) => update({ cols: Number(v) })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="48">80 mm (48)</SelectItem>
                  <SelectItem value="42">80 mm (42)</SelectItem>
                  <SelectItem value="32">58 mm (32)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t("printer.copies")}</Label>
              <Select value={String(s.copies)} onValueChange={(v) => update({ copies: Number(v) })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[1, 2, 3].map((n) => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <div className="text-sm font-medium">{t("printer.autoCut")}</div>
              <div className="text-xs text-muted-foreground">{t("printer.autoCutHint")}</div>
            </div>
            <Switch checked={s.autoCut} onCheckedChange={(v) => update({ autoCut: v })} />
          </div>

          <Button onClick={test} disabled={busy === "test"} className="w-full">
            {busy === "test" && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            <Printer className="w-4 h-4 mr-2" /> {t("printer.test")}
          </Button>

          {diag && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-medium">{t("printer.diagTitle")}</div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(diag);
                    toast.success(t("printer.diagCopied"));
                  }}
                >
                  <Copy className="w-3.5 h-3.5 mr-1" /> {t("printer.diagCopy")}
                </Button>
              </div>
              <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-all text-[11px] leading-relaxed text-muted-foreground">
                {diag}
              </pre>
            </div>
          )}

        </div>
      </DialogContent>
    </Dialog>
  );
}
