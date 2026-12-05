<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Prices are stored and computed in minutes; cheques derive from minutes (1 = 60) in src/lib/cheques.ts — keep all pricing math there, covered by cheques.test.ts.
- Orders snapshot gross/discount/total minutes, credit used/added and cheques_due at save time so tickets stay stable; client credit is derived from orders (client_credits view), never stored separately, to avoid drift.
- Cheque euro value comes from the cheque_rates table by order date, not hard-coded.
- UI strings live in src/lib/i18n/<lang>.ts (nl is the source type); client-facing text (tickets, messages, terms, item names) only uses nl/fr/en; es and dar are staff UI only, dar is RTL.
- Client messages open WhatsApp/SMS/e-mail links and are logged in message_logs; no SMS provider is connected yet.
- Roles: admin, office (shown as "point of sale"), worker in user_roles. Private system: public sign-up is off; accounts are added from the Users panel; first account becomes admin via handle_new_user trigger.
- Article pictures live in the private `article-images` bucket (public buckets are blocked); show them via signed URLs in components/article-image.tsx.
- Admin fee (euro per cheque, settings.admin_fee_per_cheque) is snapshotted on orders.admin_fee_eur with payment_method; daily totals use feesByMethod in cheques.ts.
- Client starting credit is clients.opening_credit_minutes, added inside the client_credits view so credit stays derived.
- Client list import maps loose nl/fr/en headers in src/lib/client-import.ts (tested); xlsx is dynamic-imported in the browser only.
- Items are counted at pickup: new orders save without items; items/totals are entered via the order's edit ("count items") view.
- Articles have unit piece/kg/m2; order_items.amount holds the exact (decimal) amount, quantity stays a rounded integer for old code.
- Daily cash closing lives in cash_closings; expected = previous closing's float kept + day's cash admin fees; math in cashClosing() in cheques.ts; float target is settings.cash_float_eur (admin).
- "Users" (/users) = sign-in accounts + roles; "Team" (/team) = team_members names only (no login), referenced by orders.worked_by and cash_closings.closed_by_member.
- Tickets: /ticket/$id?type=intake|receipt&lang=; HTML print + ESC/POS via src/lib/printer.ts (ported from Press & Shine); ticket bytes built in src/lib/ticket.ts. Native Epson printing (Bluetooth/LAN/USB) goes through the Capacitor `EpsonPrinter` plugin bridged in src/lib/native-printer.ts; plugin sources in native/ios, build steps in NATIVE_APP.md; the bridge must stay a no-op in the browser so the website keeps working.
- Branding (colours, logo in private `branding` bucket, ticket options) lives on settings; applyBrandColors() sets --primary/--accent plus --brand-h/--brand-s/--accent-h at runtime; every other colour in styles.css (sidebar, text, status, charts, toasts) derives from those, so never hard-code a hue; values are cached in localStorage and applied pre-paint by BRAND_BOOT_SCRIPT in __root.
- Stats period/aggregation math lives in src/lib/stats.ts (tested); weeks run Monday–Sunday, cancelled orders excluded.
- orders.taken_by (team_members) records who took in the client at intake, separate from worked_by (who did the ironing).
- BrandMark uses a CDN copy of the company logo as the signed-out/default image; private uploaded logos still override it through BrandLogo after sign-in, so no private storage access is required on the login page.
- Who worked on an order lives in order_work (one row per team member + minutes); orders.worked_by is deprecated. Shares come from workShares() in cheques.ts: the minutes staff entered; no automatic split between several people (a lone worker with nothing entered gets gross_minutes). components/work-split.tsx saves each change immediately and is shared by the order page and the workshop.
- Admin fee is paid at pick-up: orders.fee_paid_on is the day it was paid; daily fee totals and cash closing group by fee_paid_on (feesOnDay), never by order_date. Set it through feePaidOn() / components/fee-payment.tsx.
- orders.finish is 'hanger' | 'folded' (required on new orders); shown via FinishBadge and on tickets.
- QR ticket scanning (components/scan-ticket.tsx) uses getUserMedia + jsqr, loaded only in the browser; the QR holds the ticket_number. The iOS app needs NSCameraUsageDescription.
- Cash closing stores the counted notes/coins in cash_closings.counts (keys = cents); the amount kept is chosen at closing, settings.cash_float_eur is only the default.
- Menu per role lives in NAV in routes/_authenticated/route.tsx: point of sale (office) sees only overview, orders, clients, admin fees and cash closing; workshop is for admin/worker; everything else is admin only.
