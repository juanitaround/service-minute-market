import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Client = Tables<"clients">;
export type Article = Tables<"articles">;
export type Promotion = Tables<"promotions">;
export type Order = Tables<"orders">;
export type OrderItem = Tables<"order_items">;
export type Template = Tables<"message_templates">;
export type MessageLog = Tables<"message_logs">;
export type ChequeRate = Tables<"cheque_rates">;
export type Settings = Tables<"settings">;
export type OrderWork = Tables<"order_work">;
export type OrderWithClient = Order & { clients: Pick<Client, "id" | "full_name" | "phone" | "language"> | null; order_work: Pick<OrderWork, "member_id" | "minutes">[] };

function must<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw new Error(r.error.message);
  return r.data as NonNullable<T>;
}

export const clientsQuery = () => queryOptions({
  queryKey: ["clients"],
  queryFn: async () => must(await supabase.from("clients").select("*").order("full_name")),
});
export const articlesQuery = () => queryOptions({
  queryKey: ["articles"],
  queryFn: async () => must(await supabase.from("articles").select("*").order("sort_order").order("name_nl")),
});
export const promotionsQuery = () => queryOptions({
  queryKey: ["promotions"],
  queryFn: async () => must(await supabase.from("promotions").select("*").order("starts_on", { ascending: false })),
});
export const ratesQuery = () => queryOptions({
  queryKey: ["rates"],
  queryFn: async () => must(await supabase.from("cheque_rates").select("*").order("valid_from")),
});
export const settingsQuery = () => queryOptions({
  queryKey: ["settings"],
  queryFn: async () => must(await supabase.from("settings").select("*").eq("id", 1).single()),
});
export const templatesQuery = () => queryOptions({
  queryKey: ["templates"],
  queryFn: async () => must(await supabase.from("message_templates").select("*").order("name")),
});
export const ordersQuery = () => queryOptions({
  queryKey: ["orders"],
  queryFn: async () => must(await supabase.from("orders").select("*, clients(id, full_name, phone, language), order_work(member_id, minutes)").order("created_at", { ascending: false }).limit(500)) as OrderWithClient[],
});
export const orderQuery = (id: string) => queryOptions({
  queryKey: ["order", id],
  queryFn: async () => {
    const r = await supabase.from("orders").select("*, clients(*)").eq("id", id).maybeSingle();
    if (r.error) throw new Error(r.error.message);
    const order = r.data;
    const items = must(await supabase.from("order_items").select("*").eq("order_id", id).order("created_at"));
    const logs = must(await supabase.from("message_logs").select("*").eq("order_id", id).order("sent_at", { ascending: false }));
    const work = must(await supabase.from("order_work").select("*").eq("order_id", id).order("created_at"));
    return { order, items, logs, work };
  },
});
export const logsQuery = () => queryOptions({
  queryKey: ["message-logs"],
  queryFn: async () => must(await supabase.from("message_logs").select("*, clients(full_name)").order("sent_at", { ascending: false }).limit(200)),
});
export const creditsQuery = () => queryOptions({
  queryKey: ["credits"],
  queryFn: async () => {
    const rows = must(await supabase.from("client_credits").select("*"));
    const map: Record<string, number> = {};
    for (const r of rows) if (r.client_id) map[r.client_id] = r.credit_minutes ?? 0;
    return map;
  },
});
export type Category = Tables<"categories">;
export const categoriesQuery = () => queryOptions({
  queryKey: ["categories"],
  queryFn: async () => must(await supabase.from("categories").select("*").order("sort_order").order("name_nl")),
});
export type CashClosing = Tables<"cash_closings">;
export const closingsQuery = () => queryOptions({
  queryKey: ["cash-closings"],
  queryFn: async () => must(await supabase.from("cash_closings").select("*").order("day", { ascending: false }).limit(60)),
});
export type TeamMember = Tables<"team_members">;
export const teamMembersQuery = () => queryOptions({
  queryKey: ["team-members"],
  queryFn: async () => must(await supabase.from("team_members").select("*").order("sort_order").order("full_name")),
});
