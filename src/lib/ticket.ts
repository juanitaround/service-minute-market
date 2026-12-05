import { EscPos } from "@/lib/escpos";
import type { ClientLang } from "@/lib/i18n";

export type TicketVariant = "intake" | "receipt";

/** Client-facing ticket texts (nl/fr/en only). */
export const TICKET_TEXT: Record<ClientLang, Record<string, string>> = {
  nl: { finish: "Afwerking", hanger: "Op hanger", folded: "Gevouwen in wasmand", intake: "AFGIFTEBEWIJS", receipt: "AFHAALBEWIJS", client: "Klant", phone: "Tel.", orderDate: "Afgegeven", pickupDate: "Afhalen", items: "Artikelen", gross: "Totaal tijd", discount: "Korting", creditUsed: "Tegoed gebruikt", net: "Te betalen tijd", cheques: "Dienstencheques", cheque: "cheque", chequesPl: "cheques", creditAdded: "Nieuw tegoed", fee: "Administratiekost", payment: "Betaling", paid: "Betaald", unpaid: "Nog niet betaald", present: "Breng dit ticket mee bij het afhalen.", countedLater: "Uw artikelen worden geteld bij het afhalen.", thanks: "Bedankt voor uw vertrouwen!", terms: "Algemene voorwaarden", electronic: "Elektronische cheques", paper: "Papieren cheques", bancontact: "Bancontact QR", cash: "Cash", vat: "BTW" },
  fr: { finish: "Finition", hanger: "Sur cintre", folded: "Plié dans le panier", intake: "BON DE DÉPÔT", receipt: "BON DE RETRAIT", client: "Client", phone: "Tél.", orderDate: "Déposé", pickupDate: "Retrait", items: "Articles", gross: "Temps total", discount: "Réduction", creditUsed: "Crédit utilisé", net: "Temps à payer", cheques: "Titres-services", cheque: "titre", chequesPl: "titres", creditAdded: "Nouveau crédit", fee: "Frais administratifs", payment: "Paiement", paid: "Payé", unpaid: "Pas encore payé", present: "Présentez ce ticket lors du retrait.", countedLater: "Vos articles seront comptés au retrait.", thanks: "Merci pour votre confiance !", terms: "Conditions générales", electronic: "Titres électroniques", paper: "Titres papier", bancontact: "Bancontact QR", cash: "Cash", vat: "TVA" },
  en: { finish: "Finish", hanger: "On hanger", folded: "Folded in basket", intake: "DROP-OFF TICKET", receipt: "PICK-UP RECEIPT", client: "Client", phone: "Phone", orderDate: "Dropped off", pickupDate: "Pick-up", items: "Items", gross: "Total time", discount: "Discount", creditUsed: "Credit used", net: "Time to pay", cheques: "Service vouchers", cheque: "voucher", chequesPl: "vouchers", creditAdded: "New credit", fee: "Admin fee", payment: "Payment", paid: "Paid", unpaid: "Not paid yet", present: "Bring this ticket when you pick up.", countedLater: "Your items are counted at pick-up.", thanks: "Thank you for your trust!", terms: "Terms and conditions", electronic: "Electronic vouchers", paper: "Paper vouchers", bancontact: "Bancontact QR", cash: "Cash", vat: "VAT" },
};

export type TicketLine = { label: string; minutes: number };
export type TicketData = {
  variant: TicketVariant;
  lang: ClientLang;
  header: string;
  company: { name: string; address: string; phone: string; email: string; vat: string };
  ticketNumber: string;
  client: { name: string; phone: string | null } | null;
  orderDate: string;
  pickupDate: string;
  finish: string | null;
  lines: TicketLine[];
  gross: number; discount: number; creditUsed: number; net: number; cheques: number; creditAdded: number;
  fee: string; paymentMethod: string | null; paid: boolean; voucherType: string;
  footer: string; terms: string; printedAt: string;
  showQr: boolean; showClient: boolean; showTerms: boolean;
};

/** Renders a ticket as ESC/POS bytes for an 80mm/58mm thermal printer. */
export function buildTicketBytes(p: TicketData, cols: number, autoCut: boolean): Uint8Array {
  const T = TICKET_TEXT[p.lang];
  const d = new EscPos(cols);
  d.align("center").bold(true).size(2).line(p.header || p.company.name).size(1).bold(false);
  if (p.header && p.company.name) d.line(p.company.name);
  if (p.company.address) d.wrap(p.company.address);
  if (p.company.phone) d.line(p.company.phone);
  if (p.company.email) d.line(p.company.email);
  if (p.company.vat) d.line(`${T["vat"]} ${p.company.vat}`);
  d.rule("=");
  d.line(p.variant === "receipt" ? T["receipt"]! : T["intake"]!);
  d.bold(true).size(2).line(`#${p.ticketNumber}`).size(1).bold(false);
  if (p.showQr) d.qr(p.ticketNumber, cols >= 48 ? 7 : 5).line();
  d.rule("=");
  d.align("left");
  d.kv(T["orderDate"]!, p.orderDate);
  d.kv(T["pickupDate"]!, p.pickupDate);
  if (p.finish && T[p.finish]) d.kv(T["finish"]!, T[p.finish]!);
  if (p.showClient && p.client) {
    d.kv(T["client"]!, p.client.name.slice(0, 24));
    if (p.client.phone) d.kv(T["phone"]!, p.client.phone);
  }
  d.rule();
  if (p.variant === "intake") {
    d.wrap(T["countedLater"]!);
    d.rule();
    d.align("center").bold(true).line(T["present"]!).bold(false).align("left");
  } else {
    d.bold(true).line(T["items"]!).bold(false);
    for (const l of p.lines) d.kv(l.label.slice(0, cols - 10), `${l.minutes} min`);
    d.rule();
    d.kv(T["gross"]!, `${p.gross} min`);
    if (p.discount > 0) d.kv(T["discount"]!, `-${p.discount} min`);
    if (p.creditUsed > 0) d.kv(T["creditUsed"]!, `-${p.creditUsed} min`);
    d.kv(T["net"]!, `${p.net} min`);
    d.bold(true).size(2).kv(T["cheques"]!.slice(0, 12), String(p.cheques)).size(1).bold(false);
    d.line(`(1 = 60 min · ${p.voucherType === "paper" ? T["paper"] : T["electronic"]})`);
    if (p.creditAdded > 0) d.kv(T["creditAdded"]!, `+${p.creditAdded} min`);
    d.kv(T["fee"]!, p.fee);
    d.kv(T["payment"]!, p.paymentMethod ? (T[p.paymentMethod] ?? p.paymentMethod) : "—");
    d.align("center").bold(true).line(p.paid ? T["paid"]! : T["unpaid"]!).bold(false).align("left");
  }
  if (p.showTerms && p.terms) {
    d.rule();
    d.bold(true).line(T["terms"]!).bold(false);
    d.wrap(p.terms);
  }
  d.rule();
  d.align("center").line(T["thanks"]!);
  if (p.footer) d.wrap(p.footer);
  d.line(p.printedAt);
  if (autoCut) d.cut(); else d.feed(4);
  return d.build();
}
