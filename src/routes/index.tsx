import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "T.C Services portal" },
      { name: "description", content: "Dienstencheque-portaal van T.C Services." },
      { property: "og:title", content: "T.C Services portal" },
      { property: "og:description", content: "Dienstencheque-portaal van T.C Services." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/dashboard" });
  },
});
