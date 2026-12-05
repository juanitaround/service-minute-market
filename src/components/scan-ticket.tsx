import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useT } from "@/lib/i18n";

/** Opens the camera (iPad/phone/laptop), reads the ticket's QR code and opens that order. */
export function ScanTicket({ children }: { children: ReactNode }) {
  const { t } = useT();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [manual, setManual] = useState("");
  const busy = useRef(false);

  async function openTicket(raw: string) {
    const code = raw.trim().replace(/^#/, "");
    if (!code || busy.current) return;
    busy.current = true;
    const r = await supabase.from("orders").select("id").eq("ticket_number", code).maybeSingle();
    busy.current = false;
    if (r.error || !r.data) { toast.error(t("scan.notFound"), { description: `#${code}` }); return; }
    setOpen(false); setManual("");
    navigate({ to: "/orders/$id", params: { id: r.data.id } });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("scan.title")}</DialogTitle>
          <DialogDescription>{t("scan.hint")}</DialogDescription>
        </DialogHeader>
        {open && <Camera onCode={openTicket} />}
        <form className="grid grid-cols-[minmax(0,1fr)_auto] gap-2" onSubmit={(e) => { e.preventDefault(); void openTicket(manual); }}>
          <Input aria-label={t("scan.manual")} placeholder={t("scan.manual")} value={manual} onChange={(e) => setManual(e.target.value)} />
          <Button type="submit" variant="secondary">{t("scan.open")}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Camera({ onCode }: { onCode: (text: string) => void }) {
  const { t } = useT();
  const video = useRef<HTMLVideoElement>(null);
  const cb = useRef(onCode);
  cb.current = onCode;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    const canvas = document.createElement("canvas");
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        const v = video.current;
        if (stopped || !v) { stream.getTracks().forEach((x) => x.stop()); return; }
        v.srcObject = stream;
        await v.play();
        const { default: jsQR } = await import("jsqr");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        let lastScan = 0;
        let lastCode = "";
        let lastCodeAt = 0;
        const tick = (now: number) => {
          if (stopped) return;
          if (ctx && v.videoWidth > 0 && now - lastScan > 150) {
            lastScan = now;
            const scale = Math.min(1, 720 / v.videoWidth);
            const w = Math.round(v.videoWidth * scale);
            const h = Math.round(v.videoHeight * scale);
            canvas.width = w; canvas.height = h;
            ctx.drawImage(v, 0, 0, w, h);
            const found = jsQR(ctx.getImageData(0, 0, w, h).data, w, h);
            // The same code is not reported again for 3 seconds, so an unknown ticket does not spam messages.
            if (found?.data && (found.data !== lastCode || now - lastCodeAt > 3000)) {
              lastCode = found.data; lastCodeAt = now;
              cb.current(found.data);
            }
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } catch {
        if (!stopped) setFailed(true);
      }
    })();
    return () => { stopped = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((x) => x.stop()); };
  }, []);

  if (failed) return <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{t("scan.noCamera")}</p>;
  return (
    <div className="relative overflow-hidden rounded-xl bg-black">
      <video ref={video} playsInline muted className="aspect-square w-full object-cover" data-testid="scan-video" />
      <div className="pointer-events-none absolute inset-8 rounded-xl border-4 border-primary/80" />
    </div>
  );
}
