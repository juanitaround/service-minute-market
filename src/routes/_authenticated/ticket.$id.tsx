import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { translate, useT, type ClientLang } from "@/lib/i18n";
import { articlesQuery, orderQuery, ratesQuery, settingsQuery } from "@/lib/queries";
import { exactCheques, euroValue, rateOn } from "@/lib/cheques";
import { CLIENT_LOCALE, articleName, fmtDate, fmtEur } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/ticket/$id")({
  head: () => ({ meta: [{ title: "Ticket — T.C Services portal" }, { name: "description", content: "Ticket afdrukken." }, { property: "og:title", content: "Ticket — T.C Services portal" }, { property: "og:description", content: "Ticket afdrukken." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context: { queryClient: qc }, params }) => Promise.all([qc.ensureQueryData(orderQuery(params.id)), qc.ensureQueryData(settingsQuery()), qc.ensureQueryData(ratesQuery()), qc.ensureQueryData(articlesQuery())]),
  component: Ticket,
});

const TERMS_TITLE: Record<ClientLang, string> = { nl: "Algemene voorwaarden", fr: "Conditions générales", en: "Terms and conditions" };
const THANKS: Record<ClientLang, string> = { nl: "Bedankt voor uw vertrouwen!", fr: "Merci pour votre confiance !", en: "Thank you for your trust!" };

function Ticket() {
  const { id } = Route.useParams();
  const { t: ui } = useT();
  const { data } = useSuspenseQuery(orderQuery(id));
  const { data: s } = useSuspenseQuery(settingsQuery());
  const { data: rates } = useSuspenseQuery(ratesQuery());
  const { data: articles } = useSuspenseQuery(articlesQuery());
  const o = data.order!;
  const lang = ((o.clients?.language ?? "nl") as ClientLang);
  const loc = CLIENT_LOCALE[lang];
  const t = (k: Parameters<typeof translate>[1]) => translate(lang, k);
  const rate = rateOn(rates, o.order_date);
  const due = o.cheques_due;
  const terms = lang === "fr" ? s.terms_fr : lang === "en" ? s.terms_en : s.terms_nl;
  const name = (i: (typeof data.items)[number]) => {
    const a = articles.find((x) => x.id === i.article_id);
    return a ? articleName(a, lang) : i.article_name;
  };

  return (
    <div className="min-h-screen bg-muted py-6">
      <div className="no-print mx-auto mb-4 flex w-[80mm] justify-between gap-2">
        <Button variant="outline" size="sm" asChild><Link to="/orders/$id" params={{ id }}><ArrowLeft className="size-4" />{ui("common.back")}</Link></Button>
        <Button size="sm" onClick={() => window.print()}><Printer className="size-4" />{ui("common.print")}</Button>
      </div>
      <div className="print-ticket shadow-sm" dir="ltr">
        <div className="text-center">
          <div className="text-lg font-bold">{s.company_name}</div>
          {s.company_address && <div>{s.company_address}</div>}
          {s.company_phone && <div>{s.company_phone}</div>}
        </div>
        <hr className="my-2 border-dashed border-black" />
        <div className="text-center text-2xl font-bold">#{o.ticket_number}</div>
        <div>{t("orders.client")}: {o.clients?.full_name}</div>
        <div>{t("orders.orderDate")}: {fmtDate(o.order_date, loc)}</div>
        <div>{t("orders.pickupDate")}: {fmtDate(o.pickup_date, loc)}</div>
        <hr className="my-2 border-dashed border-black" />
        {data.items.map((i) => (
          <div key={i.id} className="flex justify-between gap-2"><span>{i.unit !== "piece" ? `${Number(i.amount ?? i.quantity)} ${i.unit === "kg" ? "kg" : "m²"}` : i.quantity} × {name(i)}</span><span>{i.line_minutes} min</span></div>
        ))}
        <hr className="my-2 border-dashed border-black" />
        <div className="flex justify-between"><span>{t("order.gross")}</span><span>{o.gross_minutes} min</span></div>
        {o.discount_minutes > 0 && <div className="flex justify-between"><span>{t("order.discount")}</span><span>−{o.discount_minutes} min</span></div>}
        {o.credit_used_minutes > 0 && <div className="flex justify-between"><span>{t("credit.used")}</span><span>−{o.credit_used_minutes} min</span></div>}
        <div className="flex justify-between font-bold"><span>{t("order.netTotal")}</span><span>{o.total_minutes - o.credit_used_minutes} min</span></div>
        <div className="mt-2 flex justify-between text-base font-bold"><span>{t("order.chequesDue")}</span><span>{due} {due === 1 ? t("units.cheque") : t("units.cheques")}</span></div>
        <div className="text-xs">({t("order.chequesExact")} {exactCheques(o.total_minutes - o.credit_used_minutes).toLocaleString(loc)} · 1 = 60 min{rate ? ` · ${fmtEur(euroValue(due * 60, rate), loc)}` : ""})</div>
        {o.credit_added_minutes > 0 && <div className="text-xs">{t("credit.added")}: +{o.credit_added_minutes} min</div>}
        <div className="text-xs">{t(o.voucher_type === "paper" ? "voucher.paper" : "voucher.electronic")} · {o.paid ? t("order.paid") : t("order.unpaid")}</div>
        {terms && (
          <>
            <hr className="my-2 border-dashed border-black" />
            <div className="text-[10px] font-bold">{TERMS_TITLE[lang]}</div>
            <div className="whitespace-pre-wrap text-[10px] leading-snug">{terms}</div>
          </>
        )}
        <div className="mt-3 text-center">{THANKS[lang]}</div>
      </div>
    </div>
  );
}
