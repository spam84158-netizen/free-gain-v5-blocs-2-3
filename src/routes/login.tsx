import { db } from "@/lib/db";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Globe, Loader2, Phone, ArrowLeft, CheckCircle2, ChevronDown, Lock, Mail, Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import fox from "@/assets/hero-fox.webp";
import { Logo } from "@/components/fg/Logo";
import { lovable } from "@/integrations/lovable/index";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [
    { title: "Connexion — Free Gain" },
    { name: "description", content: "Connectez-vous à Free Gain avec votre numéro de téléphone." },
    { property: "og:title", content: "Connexion — Free Gain" },
    { property: "og:description", content: "Pariez, jouez et gagnez avec Free Gain." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Login,
});

const G = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>';

const GH = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.3 3.44 9.8 8.21 11.39.6.11.82-.26.82-.58 0-.29-.01-1.05-.01-2.06-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.09-.74.08-.73.08-.73 1.2.08 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.5.99.11-.78.42-1.3.76-1.6-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.52.12-3.17 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 3-.4c1.02.004 2.04.14 3 .4 2.28-1.55 3.29-1.23 3.29-1.23.66 1.65.25 2.87.12 3.17.77.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.63-5.48 5.92.43.37.81 1.1.81 2.22 0 1.6-.01 2.9-.01 3.29 0 .32.21.69.82.57C20.56 21.8 24 17.3 24 12c0-6.63-5.37-12-12-12z"/></svg>';

const safeGet = (k: string) => { try { return localStorage.getItem(k) ?? ""; } catch { return ""; } };
const safeSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };
const safeDel = (k: string) => { try { localStorage.removeItem(k); } catch { /* ignore */ } };

/**
 * Connexion en 2 étapes, à chaque fois :
 *  1. le numéro de téléphone + un code de confirmation automatique (étape d'accueil, pas un SMS) ;
 *  2. le compte (Google ou GitHub), qui porte le solde. Le numéro est lié au compte (un numéro = un compte).
 * Plus de connexion ni d'inscription par e-mail.
 */
function Login() {
  const nav = useNavigate();
  const { session } = useAuth();
  const [busy, setBusy] = useState<"google" | "github" | "admin" | null>(null);
  const [gateStep, setGateStep] = useState<"phone" | "code" | "auth">("phone");
  const [phoneNumber, setPhoneNumber] = useState(() => safeGet("fg-last-phone"));
  const [autoCode, setAutoCode] = useState("");

  // Accès administrateur repliable
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);

  // Connecté : on lie le numéro saisi au compte (si besoin) puis on entre.
  useEffect(() => {
    if (!session) return;
    const p = safeGet("fg-pending-phone");
    if (!p) { nav({ to: "/" }); return; }
    void db.rpc("claim_phone", { _phone: p }).then(async ({ error }) => {
      safeDel("fg-pending-phone");
      if (error) {
        toast.error(/phone_taken/.test(error.message) ? "Ce numéro est déjà utilisé par un autre compte." : /phone_mismatch/.test(error.message) ? "Ce compte est lié à un autre numéro de téléphone." : "Numéro refusé, réessayez.");
        await supabase.auth.signOut();
        setGateStep("phone");
        return;
      }
      nav({ to: "/" });
    });
  }, [session, nav]);

  useEffect(() => {
    if (gateStep !== "code") return;
    const timer = window.setTimeout(() => setGateStep("auth"), 1500);
    return () => window.clearTimeout(timer);
  }, [gateStep]);

  const continueFromPhone = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = phoneNumber.replace(/\D/g, "");
    if (!/^\d{10}$/.test(digits)) {
      toast.error("Entrez un numéro de téléphone à 10 chiffres (ex: 0700000000).");
      return;
    }
    setPhoneNumber(digits);
    safeSet("fg-pending-phone", digits);
    safeSet("fg-last-phone", digits);
    setAutoCode(String(Math.floor(100000 + Math.random() * 900000)));
    setGateStep("code");
  };

  const go = async (provider: "google" | "github") => {
    setBusy(provider);
    const useNative = import.meta.env["VITE_USE_NATIVE_OAUTH"] === "true";
    if (!useNative && provider === "google") {
      try {
        const r = await lovable.auth.signInWithOAuth(
          "google",
          { redirect_uri: window.location.origin, extraParams: { prompt: "select_account" } }
        );
        if (r.error) throw r.error;
        if (r.redirected) return;
        toast.success("Bienvenue sur Free Gain");
        return;
      } catch { /* on tente la connexion native */ }
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/`,
        ...(provider === "google" ? { queryParams: { prompt: "select_account", access_type: "offline" } } : {}),
        ...(provider === "github" ? { scopes: "read:user user:email" } : {}),
      },
    });
    if (error) { setBusy(null); toast.error("Connexion impossible", { description: error.message }); }
  };

  const submitAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminEmail || !adminPassword) return;
    setBusy("admin");
    const { error } = await supabase.auth.signInWithPassword({
      email: adminEmail.trim().toLowerCase(),
      password: adminPassword,
    });
    setBusy(null);
    if (error) toast.error("Identifiants administrateur incorrects.");
    else { toast.success("Connexion administrateur réussie"); nav({ to: "/admin" }); }
  };

  const Header = (
    <header className="grid grid-cols-[auto_1fr_auto] border-b-2 border-edge bg-card text-foreground">
      <Link to="/" className="flex min-h-14 items-center border-r-2 border-edge px-4 py-4"><Logo size={34} /></Link>
      <span className="flex items-center justify-center gap-1.5 text-sm"><Globe className="size-4" />Français</span>
      <button onClick={() => toast("Assistance : utilisez le bouton assistant dans l'application")} className="min-h-14 border-l-2 border-edge px-4 text-sm font-bold">Assistance</button>
    </header>
  );

  if (gateStep !== "auth") {
    return (
      <div className="fg-login bg-background pb-10 text-foreground">
        {Header}

        <section className="fg-login-banner crossmarks !mx-4 !my-6 !gap-3 !p-5 sm:!mx-6 sm:!gap-6 sm:!p-8">
          <img src={fox} alt="Aigle Free Gain" width={106} height={106} fetchPriority="high" className="order-last !h-20 !w-20 sm:!h-28 sm:!w-28" />
          <div className="min-w-0 flex-1">
            <div className="eyebrow">Bienvenue</div>
            <h1 className="font-display mt-1 text-[26px] font-bold leading-[1.05]">
              {gateStep === "phone" ? <>Entrez votre <span className="text-foreground underline decoration-2 underline-offset-4">numéro.</span></> : <>Validation du <span className="text-foreground underline decoration-2 underline-offset-4">code.</span></>}
            </h1>
            <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-semibold">
              {["Accès direct", "Paiements mobiles", "Free Gain"].map((t) => (
                <span key={t} className="ink-chip bg-cream px-2.5 py-1">{t}</span>
              ))}
            </div>
          </div>
        </section>

        <div className="fg-login-form ink-card !mx-4 space-y-6 p-5 sm:!mx-auto sm:p-8">
          {gateStep === "phone" ? (
            <>
              <div>
                <h2 className="font-display text-xl font-extrabold tracking-tight">Numéro de téléphone</h2>
                <p className="mt-1 text-sm text-muted-foreground">Saisissez votre numéro pour accéder à votre solde et à vos paris.</p>
              </div>
              <form onSubmit={continueFromPhone} className="space-y-5">
                <label className="block">
                  <span className="mb-1.5 block text-xs text-muted-foreground">Numéro mobile (Wave / MTN / Moov / Orange)</span>
                  <div className="ink-card flex min-h-14 items-center gap-3 px-4 focus-within:ring-2 focus-within:ring-edge focus-within:ring-offset-4">
                    <Phone className="size-4 shrink-0 text-muted-foreground" />
                    <span className="num border-r-2 border-edge pr-3 text-sm font-bold">+225</span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      maxLength={10}
                      required
                      placeholder="0700000000"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      className="num !min-h-0 min-w-0 flex-1 !border-0 bg-transparent !p-0 text-base !shadow-none outline-none"
                    />
                  </div>
                </label>
                <button type="submit" className="ink-btn w-full bg-fg-yellow text-ink">
                  Continuer
                </button>
              </form>
            </>
          ) : (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-full border-2 border-edge bg-fg-yellow text-ink">
                <Phone className="size-6" />
              </div>
              <div>
                <h2 className="font-display text-xl font-extrabold tracking-tight">Code de confirmation</h2>
                <p className="num mt-1 text-sm text-muted-foreground">Numéro +225 {phoneNumber}</p>
              </div>
              <div className="flex justify-center gap-1.5 sm:gap-2" aria-label="Code de confirmation">
                {autoCode.split("").map((digit, index) => (
                  <span key={index} className="ink-card num flex h-12 min-w-0 flex-1 items-center justify-center bg-cream text-xl font-bold">{digit}</span>
                ))}
              </div>
              <div className="flex items-center justify-center gap-2 text-sm font-bold text-foreground" role="status">
                <CheckCircle2 className="size-4" /> Code saisi automatiquement
              </div>
              <button type="button" onClick={() => { setGateStep("phone"); setAutoCode(""); }}
                className="mx-auto flex min-h-11 items-center gap-2 py-2 text-sm text-muted-foreground underline underline-offset-4">
                <ArrowLeft className="size-4" /> Modifier le numéro
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="fg-login bg-background pb-10 text-foreground">
      {Header}

      <section className="fg-login-banner crossmarks !mx-4 !my-6 !gap-3 !p-5 sm:!mx-6 sm:!gap-6 sm:!p-8">
        <img src={fox} alt="Aigle Free Gain" width={106} height={106} fetchPriority="high" className="order-last !h-20 !w-20 sm:!h-28 sm:!w-28" />
        <div className="min-w-0 flex-1">
          <div className="eyebrow">Dernière étape</div>
          <h1 className="font-display mt-1 text-[26px] font-bold leading-[1.05]">Choisissez votre <span className="text-foreground underline decoration-2 underline-offset-4">compte.</span></h1>
          <p className="mt-2 text-xs text-muted-foreground">Numéro +225 {phoneNumber} · votre solde est enregistré sur votre compte.</p>
        </div>
      </section>

      <div className="fg-login-form ink-card !mx-4 space-y-5 p-5 sm:!mx-auto sm:p-8">
        <div>
          <div className="eyebrow mb-2">Connexion / inscription</div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight">Votre compte, votre solde.</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Déjà inscrit ? Retrouvez votre compte. Première visite ? Continuez avec un fournisseur pour créer votre compte.</p>
        </div>
        <button
          onClick={() => void go("google")}
          disabled={!!busy}
          className="ink-btn relative w-full bg-cream text-ink disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy === "google"
            ? <Loader2 className="absolute left-4 size-[18px] animate-spin" />
            : <span aria-hidden="true" className="size-[18px]" dangerouslySetInnerHTML={{ __html: G }} />}
          Continuer avec Google
        </button>

        <button
          onClick={() => void go("github")}
          disabled={!!busy}
          className="ink-btn relative w-full bg-ink text-cream disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy === "github"
            ? <Loader2 className="absolute left-4 size-[18px] animate-spin" />
            : <span aria-hidden="true" className="size-[18px]" dangerouslySetInnerHTML={{ __html: GH }} />}
          Continuer avec GitHub
        </button>

        <button
          type="button"
          onClick={() => { setGateStep("phone"); setAutoCode(""); }}
          className="mx-auto mt-2 flex min-h-11 items-center justify-center gap-1.5 text-sm text-muted-foreground underline underline-offset-4"
        >
          <ArrowLeft className="size-3.5" /> Changer de numéro
        </button>

        <p className="border-t-2 border-edge pt-5 text-center text-xs leading-relaxed text-muted-foreground">
          En continuant, vous acceptez les <Link to="/terms" className="underline">conditions d'utilisation</Link> · <Link to="/privacy-policy" className="underline">confidentialité</Link> · <Link to="/faq" className="underline">FAQ</Link> · 18+
        </p>

        {/* Accès discret Administrateur */}
        <div className="mt-6 border-t-2 border-edge pt-4">
          <button
            type="button"
            onClick={() => setShowAdminLogin(!showAdminLogin)}
            className="flex min-h-11 w-full items-center justify-between text-sm font-bold text-foreground"
          >
            <span className="flex items-center gap-1.5"><Lock className="size-3.5" /> Espace Administrateur</span>
            <ChevronDown className={cn("size-4 transition-transform", showAdminLogin && "rotate-180")} />
          </button>

          {showAdminLogin && (
            <form onSubmit={submitAdmin} className="mt-4 space-y-5 rounded-2xl border-2 border-edge bg-cream p-4">
              <label className="block text-xs">
                <span className="mb-1 block text-muted-foreground">Email administrateur</span>
                <div className="ink-card flex min-h-12 items-center gap-2 bg-card px-3 focus-within:ring-2 focus-within:ring-edge">
                  <Mail className="size-4 text-muted-foreground" />
                  <input type="email" required value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} placeholder="admin@gmail.com" className="!min-h-0 min-w-0 w-full !border-0 bg-transparent !p-0 text-sm !shadow-none outline-none" />
                </div>
              </label>
              <label className="block text-xs">
                <span className="mb-1 block text-muted-foreground">Mot de passe</span>
                <div className="ink-card flex min-h-12 items-center gap-2 bg-card px-3 focus-within:ring-2 focus-within:ring-edge">
                  <input type={showPwd ? "text" : "password"} required value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} placeholder="••••••••" className="!min-h-0 min-w-0 w-full !border-0 bg-transparent !p-0 text-sm !shadow-none outline-none" />
                  <button type="button" onClick={() => setShowPwd(!showPwd)} aria-label={showPwd ? "Masquer le mot de passe" : "Afficher le mot de passe"} className="flex size-11 shrink-0 items-center justify-center text-muted-foreground">
                    {showPwd ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </label>
              <button type="submit" disabled={busy === "admin"} className="ink-btn w-full bg-ink text-cream disabled:opacity-60">
                {busy === "admin" ? <Loader2 className="size-4 animate-spin" /> : "Connexion Admin"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
