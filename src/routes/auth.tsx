import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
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

function GoogleLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
  );
}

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

  async function social(provider: "google" | "lovable") {
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
    if (result.error) { toast.error(t("auth.error")); return; }
    if (result.redirected) return;
    navigate({ to: "/dashboard" });
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between bg-sidebar text-sidebar-foreground p-12">
        <div className="flex items-center gap-3">
          <BrandMark className="size-11" />
          <span className="font-display text-xl font-bold">T.C Services</span>
        </div>
        <div>
          <p className="font-display text-5xl font-bold leading-tight">1 dienstencheque<br /><span className="text-sidebar-primary">= 60 minuten.</span></p>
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
            <div className="space-y-2">
              <Button type="button" variant="outline" className="w-full h-11 bg-[#FFFFFF] text-[#1F1F1F] border-[#747775] hover:bg-[#F7F7F7] hover:text-[#1F1F1F]" onClick={() => social("google")}>
                <GoogleLogo /> {t("auth.google")}
              </Button>
              <Button type="button" variant="outline" className="w-full h-11" onClick={() => social("lovable")}>
                <LovableMark className="size-[18px]" /> {t("auth.lovable")}
              </Button>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground"><div className="h-px flex-1 bg-border" />{t("auth.or")}<div className="h-px flex-1 bg-border" /></div>
            <form onSubmit={submit} className="space-y-4">
              {mode === "up" && (
                <div className="space-y-1.5"><Label htmlFor="fn">{t("auth.fullName")}</Label><Input id="fn" value={fullName} onChange={(e) => setFullName(e.target.value)} required /></div>
              )}
              <div className="space-y-1.5"><Label htmlFor="em">{t("auth.email")}</Label><Input id="em" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
              <div className="space-y-1.5"><Label htmlFor="pw">{t("auth.password")}</Label><Input id="pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} /></div>
              <Button type="submit" className="w-full h-11" disabled={busy}>{mode === "in" ? t("auth.signIn") : t("auth.signUp")}</Button>
            </form>
            <button type="button" className="text-sm text-primary hover:underline" onClick={() => setMode(mode === "in" ? "up" : "in")}>
              {mode === "in" ? t("auth.toSignUp") : t("auth.toSignIn")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
