import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/status-badge";
import { OrderForm } from "@/components/order-form";
import { useT } from "@/lib/i18n";
import { articlesQuery, categoriesQuery, clientsQuery, creditsQuery, promotionsQuery, ratesQuery, settingsQuery, teamMembersQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/orders/new")({
  head: () => ({ meta: [{ title: "Nieuwe bestelling — T.C Services portal" }, { name: "description", content: "Nieuwe bestelling aanmaken." }, { property: "og:title", content: "Nieuwe bestelling — T.C Services portal" }, { property: "og:description", content: "Nieuwe bestelling aanmaken." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  loader: ({ context: { queryClient: qc } }) => Promise.all([qc.ensureQueryData(clientsQuery()), qc.ensureQueryData(articlesQuery()), qc.ensureQueryData(promotionsQuery()), qc.ensureQueryData(ratesQuery()), qc.ensureQueryData(creditsQuery()), qc.ensureQueryData(categoriesQuery()), qc.ensureQueryData(settingsQuery()), qc.ensureQueryData(teamMembersQuery())]),
  component: NewOrder,
});

function NewOrder() {
  const { t } = useT();
  return (
    <div>
      <PageHeader title={t("nav.newOrder")} />
      <OrderForm />
    </div>
  );
}
