import { createFileRoute, Link, Outlet, redirect, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { ClipboardList, Hammer, LayoutDashboard, Euro, Upload, LogOut, Megaphone, ScanLine, Menu, MessageSquare, Package, Plus, Settings, UserCog, Users, Wallet, BarChart3, Palette, Contact } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ScanTicket } from "@/components/scan-ticket";
import { BrandLogo } from "@/components/brand-logo";
import { settingsQuery } from "@/lib/queries";
import { applyBrandColors } from "@/lib/branding";
import { useRoleFlags, type AppRole } from "@/hooks/use-auth";
import { useT, type TKey } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: Layout,
});

type Nav = { to: string; icon: typeof LayoutDashboard; label: TKey; roles?: AppRole[] };
// The point-of-sale (office) account only sees what the counter needs: orders, clients, admin fees and the cash closing.
const NAV: Nav[] = [
  { to: "/dashboard", icon: LayoutDashboard, label: "nav.dashboard" },
  { to: "/orders", icon: ClipboardList, label: "nav.orders" },
  { to: "/workshop", icon: Hammer, label: "nav.workshop", roles: ["admin", "worker"] },
  { to: "/clients", icon: Users, label: "nav.clients", roles: ["admin", "office"] },
  { to: "/fees", icon: Euro, label: "nav.fees", roles: ["admin", "office"] },
  { to: "/cash", icon: Wallet, label: "nav.cash", roles: ["admin", "office"] },
  { to: "/stats", icon: BarChart3, label: "nav.stats", roles: ["admin"] },
  { to: "/import", icon: Upload, label: "nav.import", roles: ["admin"] },
  { to: "/promotions", icon: Megaphone, label: "nav.promotions", roles: ["admin"] },
  { to: "/messages", icon: MessageSquare, label: "nav.messages", roles: ["admin"] },
  { to: "/articles", icon: Package, label: "nav.articles", roles: ["admin"] },
  { to: "/settings", icon: Settings, label: "nav.settings", roles: ["admin"] },
  { to: "/appearance", icon: Palette, label: "nav.appearance", roles: ["admin"] },
  { to: "/team", icon: Contact, label: "nav.team", roles: ["admin"] },
  { to: "/users", icon: UserCog, label: "nav.users", roles: ["admin"] },
];

function Layout() {
  const { user } = Route.useRouteContext();
  const { t } = useT();
  const { roles, isOffice, isStaff, isLoading } = useRoleFlags();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const { data: settings } = useQuery({ ...settingsQuery(), enabled: isStaff });
  useEffect(() => { if (settings) applyBrandColors(settings.brand_color, settings.accent_color); }, [settings]);

  if (pathname.startsWith("/ticket/")) return <Outlet />;

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const items = NAV.filter((n) => !n.roles || n.roles.some((r) => roles.includes(r)));
  const roleLabel = roles.includes("admin") ? t("roles.admin") : roles.includes("office") ? t("roles.office") : roles.includes("worker") ? t("roles.worker") : t("roles.none");

  const side = (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-3 p-5">
        <BrandLogo path={settings?.logo_path} />
        <div className="min-w-0">
          <div className="font-display font-bold leading-tight truncate">{t("app.name")}</div>
          <div className="text-xs text-sidebar-foreground/60">{t("app.tagline")}</div>
        </div>
      </div>
      {isOffice && (
        <div className="px-3 pb-3">
          <Button asChild className="w-full h-11 bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/90">
            <Link to="/orders/new"><Plus className="size-4" />{t("nav.newOrder")}</Link>
          </Button>
        </div>
      )}
      {isStaff && (
        <div className="px-3 pb-3">
          <ScanTicket>
            <Button variant="outline" className="h-11 w-full border-sidebar-border bg-transparent text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"><ScanLine className="size-4" />{t("scan.button")}</Button>
          </ScanTicket>
        </div>
      )}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3">
        {isStaff && items.map((n) => (
          <NavLink key={n.to} to={n.to} icon={<n.icon className="size-5 shrink-0" />}>{t(n.label)}</NavLink>
        ))}
      </nav>
      <div className="space-y-1 border-t border-sidebar-border p-3">
        <div className="px-3 py-1 text-xs">
          <div className="truncate font-medium">{user.email}</div>
          <div className="text-sidebar-foreground/60">{roleLabel}</div>
        </div>
        <LanguageSwitcher className="w-full justify-start hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" />
        <Button variant="ghost" size="sm" onClick={signOut} className="w-full justify-start hover:bg-sidebar-accent hover:text-sidebar-accent-foreground">
          <LogOut className="size-4" />{t("nav.signOut")}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="no-print hidden w-64 shrink-0 lg:block sticky top-0 h-screen">{side}</aside>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-72 border-sidebar-border bg-sidebar p-0">
          <SheetTitle className="sr-only">{t("nav.menu")}</SheetTitle>
          {side}
        </SheetContent>
      </Sheet>
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur lg:hidden">
          <Button variant="ghost" size="icon" aria-label={t("nav.menu")} onClick={() => setOpen(true)}><Menu className="size-5" /></Button>
          <BrandLogo path={settings?.logo_path} className="size-8" />
          <span className="min-w-0 truncate font-display font-bold">{t("app.name")}</span>
          <div className="ms-auto flex items-center gap-1">
            <LanguageSwitcher />
            {isStaff && <ScanTicket><Button variant="outline" size="icon" aria-label={t("scan.button")}><ScanLine className="size-4" /></Button></ScanTicket>}
            {isOffice && <Button asChild size="icon" aria-label={t("nav.newOrder")}><Link to="/orders/new"><Plus className="size-4" /></Link></Button>}
          </div>
        </header>
        {!isLoading && !isStaff && <div className="border-b border-warning/40 bg-warning/20 px-6 py-3 text-sm">{t("nav.noRole")}</div>}
        <div className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-6 lg:p-8">{isStaff ? <Outlet /> : null}</div>
      </main>
    </div>
  );
}

function NavLink({ to, icon, children }: { to: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
      activeProps={{ className: "bg-sidebar-accent text-sidebar-accent-foreground font-medium" }}
    >
      {icon}{children}
    </Link>
  );
}
