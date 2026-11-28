import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type AppRole = "admin" | "office" | "worker";

export function useMyRoles() {
  return useQuery({
    queryKey: ["my-roles"],
    queryFn: async (): Promise<AppRole[]> => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return [];
      const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", u.user.id);
      if (error) throw error;
      return (data ?? []).map((r) => r.role);
    },
  });
}

export function useRoleFlags() {
  const { data: roles = [], isLoading } = useMyRoles();
  const isAdmin = roles.includes("admin");
  const isOffice = isAdmin || roles.includes("office");
  return { roles, isAdmin, isOffice, isStaff: roles.length > 0, isLoading };
}
