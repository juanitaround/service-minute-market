import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LanguageSwitcher } from "@/components/language-switcher";
import { BrandMark } from "@/components/brand";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Aanmelden — T.C Services portal" },
      { name: "description", content: "Meld u aan bij het T.C Services portaal." },
      { property: "og:title", content: "Aanmelden — T.C Services portal" },
      { property: "og:description", content: "Meld u aan bij het T.C Services portaal." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { t } = useT();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: "/dashboard" });
      } else {
        const { data, error } = await supabase.auth.signUp({
          email, password,
          options: { emailRedirectTo: window.location.origin, data: { full_name: fullName } },
        });
        if (error) throw error;
        if (data.session) navigate({ to: "/dashboard" });
        else toast.success(t("auth.checkEmail"));
      }
    } catch (err) {
      toast.error(t("auth.error"), { description: err instanceof Error ? err.message : undefined });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between bg-sidebar text-sidebar-foreground p-12">
        <div className="flex items-center gap-3">
          <BrandMark className="size-11" />
          <span className="font-display text-xl font-bold">T.C Services</span>
        </div>
        <div>
          <p dir="ltr" className="font-display text-5xl font-bold leading-tight text-start">1 dienstencheque<br /><span className="text-sidebar-primary">= 60 minuten.</span></p>
          <p className="mt-4 text-sidebar-foreground/70 max-w-sm">{t("app.tagline")}</p>
        </div>
        <p className="text-sm text-sidebar-foreground/50">© T.C Services</p>
      </div>
      <div className="flex flex-col p-6">
        <div className="flex justify-end"><LanguageSwitcher /></div>
        <div className="flex-1 flex items-center justify-center">
          <div className="w-full max-w-sm space-y-6">
            <div className="lg:hidden flex items-center gap-3"><BrandMark /><span className="font-display text-lg font-bold">T.C Services</span></div>
            <div>
              <h1 className="text-3xl font-bold">{mode === "in" ? t("auth.title") : t("auth.signUp")}</h1>
              <p className="text-muted-foreground mt-1">{t("auth.subtitle")}</p>
            </div>
            <form onSubmit={submit} className="space-y-4">
              {mode === "up" && (
                <div className="space-y-1.5"><Label htmlFor="fn">{t("auth.fullName")}</Label><Input id="fn" value={fullName} onChange={(e) => setFullName(e.target.value)} required /></div>
              )}
              <div className="space-y-1.5"><Label htmlFor="em">{t("auth.email")}</Label><Input id="em" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
              <div className="space-y-1.5"><Label htmlFor="pw">{t("auth.password")}</Label><Input id="pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} /></div>
              <Button type="submit" className="w-full h-11" disabled={busy}>{mode === "in" ? t("auth.signIn") : t("auth.signUp")}</Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
