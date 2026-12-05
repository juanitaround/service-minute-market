import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FeePayment } from "@/components/fee-payment";
import { PrinterSettingsDialog } from "@/components/printer-settings-dialog";
import { useLogoUrl } from "@/components/brand-logo";
import { useT, type ClientLang } from "@/lib/i18n";
import { articlesQuery, orderQuery, settingsQuery } from "@/lib/queries";
import { CLIENT_LOCALE, articleName, fmtDate, fmtEur } from "@/lib/format";
import { TICKET_TEXT, buildTicketBytes, type TicketData, type TicketVariant } from "@/lib/ticket";
import { loadPrinter, printBytes, printerErrorKey } from "@/lib/printer";
import { usePrinterT } from "@/lib/printer-i18n";
import { qrDataUrl } from "@/lib/qr";

const LANGS: { code: ClientLang; label: string }[] = [{ code: "nl", label: "Nederlands" }, { code: "fr", label: "Français" }, { code: "en", label: "English" }];

export const Route = createFileRoute("/_authenticated/ticket/$id")({
  validateSearch: (s: Record<string, unknown>): { type?: TicketVariant; lang?: ClientLang } => ({
    ...(s["type"] === "intake" || s["type"] === "receipt" ? { type: s["type"] } : {}),
    ...(s["lang"] === "nl" || s["lang"] === "fr" || s["lang"] === "en" ? { lang: s["lang"] } : {}),
  }),
  head: () => ({ meta: [{ title: "Ticket — T.C Services portal" }, { name: "description", content: "Ticket afdrukken." }, { property: "og:title", content: "Ticket — T.C Services portal" }, { property: "og:description", content: "Ticket afdrukken." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context: { queryClient: qc }, params }) => Promise.all([qc.ensureQueryData(orderQuery(params.id)), qc.ensureQueryData(settingsQuery()), qc.ensureQueryData(articlesQuery())]),
  component: Ticket,
});

function Ticket() {
  const { id } = Route.useParams();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { t: ui } = useT();
  const { t: pt } = usePrinterT();
  const { data } = useSuspenseQuery(orderQuery(id));
  const { data: s } = useSuspenseQuery(settingsQuery());
  const { data: articles } = useSuspenseQuery(articlesQuery());
  const o = data.order!;
  const variant: TicketVariant = search.type ?? (data.items.length > 0 ? "receipt" : "intake");
  const lang: ClientLang = search.lang ?? ((o.clients?.language ?? "nl") as ClientLang);
  const loc = CLIENT_LOCALE[lang];
  const T = TICKET_TEXT[lang];
  const logo = useLogoUrl(s.ticket_show_logo ? s.logo_path : null);
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => { qrDataUrl(o.ticket_number, 220).then(setQr).catch(() => setQr(null)); }, [o.ticket_number]);

  const unitLabel = (u: string) => (u === "kg" ? "kg" : "m²");
  const lineLabel = (i: (typeof data.items)[number]) => {
    const a = articles.find((x) => x.id === i.article_id);
    const n = a ? articleName(a, lang) : i.article_name;
    return `${i.unit !== "piece" ? `${Number(i.amount ?? i.quantity)} ${unitLabel(i.unit)}` : `${i.quantity}×`} ${n}`;
  };
  const footer = (lang === "fr" ? s.ticket_footer_fr : lang === "en" ? s.ticket_footer_en : s.ticket_footer_nl).trim();
  const terms = (lang === "fr" ? s.terms_fr : lang === "en" ? s.terms_en : s.terms_nl).trim();
  const td: TicketData = {
    variant, lang, header: s.ticket_header, ticketNumber: o.ticket_number,
    company: { name: s.company_name, address: s.company_address, phone: s.company_phone, email: s.company_email, vat: s.vat_number },
    client: o.clients ? { name: o.clients.full_name, phone: o.clients.phone } : null,
    orderDate: fmtDate(o.order_date, loc), pickupDate: fmtDate(o.pickup_date, loc), finish: o.finish,
    lines: data.items.map((i) => ({ label: lineLabel(i), minutes: i.line_minutes })),
    gross: o.gross_minutes, discount: o.discount_minutes, creditUsed: o.credit_used_minutes, net: o.total_minutes - o.credit_used_minutes,
    cheques: o.cheques_due, creditAdded: o.credit_added_minutes, fee: fmtEur(Number(o.admin_fee_eur), loc),
    paymentMethod: o.payment_method, paid: o.paid, voucherType: o.voucher_type,
    footer, terms, printedAt: new Date().toLocaleString(loc),
    showQr: s.ticket_show_qr, showClient: s.ticket_show_client, showTerms: s.ticket_show_terms,
  };

  async function print() {
    const settings = loadPrinter();
    if (settings.mode === "browser") { window.print(); return; }
    const res = await printBytes((cols) => buildTicketBytes(td, cols, settings.autoCut), { allowPrompt: true, settings });
    if (res.ok) toast.success(pt("printer.sent"));
    else if (res.fallback) window.print();
    else toast.error(pt(printerErrorKey(res.code)));
  }
  const go = (p: { type?: TicketVariant; lang?: ClientLang }) => navigate({ to: "/ticket/$id", params: { id }, search: { type: variant, lang, ...p } });
  const Row = ({ k, v, b }: { k: string; v: string; b?: boolean }) => <div className={`flex justify-between gap-2 ${b ? "font-bold" : ""}`}><span>{k}</span><span>{v}</span></div>;

  return (
    <div className="min-h-screen bg-muted py-6">
      <div className="no-print mx-auto mb-4 w-full max-w-md space-y-3 px-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button variant="outline" size="sm" asChild><Link to="/orders/$id" params={{ id }}><ArrowLeft className="size-4" />{ui("common.back")}</Link></Button>
          <div className="flex items-center gap-2">
            <PrinterSettingsDialog trigger={<Button variant="outline" size="icon" aria-label={pt("printer.title")}><Printer className="size-4" /></Button>} />
            <Button size="sm" onClick={print}><Printer className="size-4" />{ui("common.print")}</Button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(["intake", "receipt"] as const).map((v) => <Button key={v} size="sm" variant={variant === v ? "default" : "outline"} onClick={() => go({ type: v })}>{ui(v === "intake" ? "ticket.intake" : "ticket.receipt")}</Button>)}
        </div>
        {variant === "receipt" && <FeePayment order={o} className="bg-card" />}
        <div className="grid grid-cols-3 gap-2">
          {LANGS.map((l) => <Button key={l.code} size="sm" variant={lang === l.code ? "secondary" : "ghost"} onClick={() => go({ lang: l.code })}>{l.label}</Button>)}
        </div>
      </div>
      <div className="print-ticket shadow-sm" dir="ltr">
        <div className="text-center">
          {logo && <img src={logo} alt="" className="mx-auto mb-1 max-h-16 object-contain" />}
          {s.ticket_header && <div className="text-lg font-bold">{s.ticket_header}</div>}
          <div className={s.ticket_header ? "" : "text-lg font-bold"}>{s.company_name}</div>
          {s.company_address && <div className="text-[11px]">{s.company_address}</div>}
          {s.company_phone && <div className="text-[11px]">{s.company_phone}</div>}
          {s.company_email && <div className="text-[11px]">{s.company_email}</div>}
          {s.vat_number && <div className="text-[11px]">{T["vat"]} {s.vat_number}</div>}
        </div>
        <div className="my-2 border-y border-dashed border-black py-2 text-center">
          <div className="text-xs">{variant === "receipt" ? T["receipt"] : T["intake"]}</div>
          <div className="text-3xl font-bold tracking-wide">#{o.ticket_number}</div>
          {s.ticket_show_qr && qr && <img src={qr} alt="QR" className="mx-auto mt-1 size-28" />}
        </div>
        <Row k={T["orderDate"]!} v={td.orderDate} />
        <Row k={T["pickupDate"]!} v={td.pickupDate} />
        {o.finish && T[o.finish] && <Row k={T["finish"]!} v={T[o.finish]!} b />}
        {s.ticket_show_client && td.client && <><Row k={T["client"]!} v={td.client.name} />{td.client.phone && <Row k={T["phone"]!} v={td.client.phone} />}</>}
        <hr className="my-2 border-dashed border-black" />
        {variant === "intake" ? (
          <>
            <div>{T["countedLater"]}</div>
            <hr className="my-2 border-dashed border-black" />
            <div className="text-center font-bold">{T["present"]}</div>
          </>
        ) : (
          <>
            <div className="font-bold">{T["items"]}</div>
            {td.lines.map((l, i) => <Row key={i} k={l.label} v={`${l.minutes} min`} />)}
            <hr className="my-2 border-dashed border-black" />
            <Row k={T["gross"]!} v={`${td.gross} min`} />
            {td.discount > 0 && <Row k={T["discount"]!} v={`−${td.discount} min`} />}
            {td.creditUsed > 0 && <Row k={T["creditUsed"]!} v={`−${td.creditUsed} min`} />}
            <Row k={T["net"]!} v={`${td.net} min`} b />
            <div className="mt-1 flex justify-between text-base font-bold"><span>{T["cheques"]}</span><span>{td.cheques} {td.cheques === 1 ? T["cheque"] : T["chequesPl"]}</span></div>
            <div className="text-[10px]">(1 = 60 min · {o.voucher_type === "paper" ? T["paper"] : T["electronic"]})</div>
            {td.creditAdded > 0 && <Row k={T["creditAdded"]!} v={`+${td.creditAdded} min`} />}
            <Row k={T["fee"]!} v={td.fee} />
            <Row k={T["payment"]!} v={o.payment_method ? (T[o.payment_method] ?? o.payment_method) : "—"} />
            <div className="mt-1 text-center font-bold">{o.paid ? T["paid"] : T["unpaid"]}</div>
          </>
        )}
        {s.ticket_show_terms && terms && (
          <>
            <hr className="my-2 border-dashed border-black" />
            <div className="text-[10px] font-bold">{T["terms"]}</div>
            <div className="whitespace-pre-wrap text-[10px] leading-snug">{terms}</div>
          </>
        )}
        <div className="mt-3 border-t border-dashed border-black pt-2 text-center text-[11px]">
          <div>{T["thanks"]}</div>
          {footer && <div className="whitespace-pre-wrap">{footer}</div>}
          <div>{td.printedAt}</div>
        </div>
      </div>
    </div>
  );
}
