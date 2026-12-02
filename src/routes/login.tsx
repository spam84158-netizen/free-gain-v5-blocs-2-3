import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Globe, Check, Loader2, ShieldCheck, Gift, Wallet, Mail, Eye, EyeOff, Phone, ArrowLeft, CheckCircle2 } from "lucide-react";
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
    { name: "description", content: "Connectez-vous à Free Gain par e-mail, Google ou Apple." },
    { property: "og:title", content: "Connexion — Free Gain" },
    { property: "og:description", content: "Pariez, jouez et gagnez avec Free Gain." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Login,
});

// Logo Google officiel SVG (couleurs Google)
const G = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>';

// Logo GitHub SVG
const GH = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.3 3.44 9.8 8.21 11.39.6.11.82-.26.82-.58 0-.29-.01-1.05-.01-2.06-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.09-.74.08-.73.08-.73 1.2.08 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.5.99.11-.78.42-1.3.76-1.6-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.52.12-3.17 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 3-.4c1.02.004 2.04.14 3 .4 2.28-1.55 3.29-1.23 3.29-1.23.66 1.65.25 2.87.12 3.17.77.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.63-5.48 5.92.43.37.81 1.1.81 2.22 0 1.6-.01 2.9-.01 3.29 0 .32.21.69.82.57C20.56 21.8 24 17.3 24 12c0-6.63-5.37-12-12-12z"/></svg>';

/** Messages clairs pour les échecs d'inscription, dont l'envoi d'e-mail (SMTP Brevo mal configuré, quota dépassé). */
function signUpMessage(error: { message: string; status?: number; code?: string }): string {
  const m = error.message ?? "";
  const c = error.code ?? "";
  if (/registered|exists/i.test(m) || c === "user_already_exists") return "Un compte existe déjà avec cet e-mail. Connectez-vous.";
  if (c === "over_email_send_rate_limit" || /rate limit|too many/i.test(m) || error.status === 429) return "Trop d'e-mails envoyés pour le moment. Patientez quelques minutes puis réessayez.";
  if (/sending (confirmation|recovery|magic|email)|error sending|smtp|unexpected_failure/i.test(m + " " + c) || error.status === 500) return "L'e-mail de confirmation n'a pas pu être envoyé (service e-mail indisponible). Réessayez plus tard ou connectez-vous avec Google ou GitHub.";
  if (/password/i.test(m)) return "Mot de passe refusé : utilisez au moins 8 caractères.";
  if (/invalid.*email|email.*invalid/i.test(m)) return "Adresse e-mail invalide.";
  return "Inscription impossible : " + m;
}

function Login() {
  const nav = useNavigate();
  const { session } = useAuth();
  const [agree, setAgree] = useState(false);
  const [agreeErr, setAgreeErr] = useState(false);
  const [busy, setBusy] = useState<"google" | "github" | "apple" | "email" | null>(null);
  const [mode, setMode] = useState<"in" | "up" | "reset">("in");
  const [email, setEmail] = useState("");
  const [pwd, setPwd] = useState("");
  const [show, setShow] = useState(false);
  // Adresse en attente de confirmation (inscription faite, e-mail à confirmer) : permet de renvoyer l'e-mail.
  const [awaiting, setAwaiting] = useState<string | null>(null);

  // Première étape d'accueil : numéro, puis code de confirmation automatique.
  // Cette étape d'interface ne remplace pas une authentification téléphonique réelle.
  const [gateStep, setGateStep] = useState<"phone" | "code" | "auth">(() => {
    try {
      return localStorage.getItem("fg-phone-confirmed") === "true" ? "auth" : "phone";
    } catch {
      return "phone";
    }
  });
  const [phoneNumber, setPhoneNumber] = useState("");
  const [autoCode, setAutoCode] = useState("");

  useEffect(() => {
    if (!session) return;
    const p = localStorage.getItem("fg-pending-phone");
    if (!p) { nav({ to: "/" }); return; }
    void supabase.rpc("claim_phone", { _phone: p }).then(async ({ error }) => {
      localStorage.removeItem("fg-pending-phone");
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
    const timer = window.setTimeout(() => {
      try { localStorage.setItem("fg-phone-confirmed", "true"); } catch {}
      setGateStep("auth");
    }, 1700);
    return () => window.clearTimeout(timer);
  }, [gateStep]);

  const continueFromPhone = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = phoneNumber.replace(/\D/g, "");
    if (!/^\d{10}$/.test(digits)) {
      toast.error("Entrez un numéro de téléphone à 10 chiffres.");
      return;
    }
    setPhoneNumber(digits);
    try { localStorage.setItem("fg-pending-phone", digits); } catch { /* ignore */ }
    setAutoCode(String(Math.floor(100000 + Math.random() * 900000)));
    setGateStep("code");
  };

  /**
   * Connexion OAuth — stratégie double :
   * 1. Essaye Lovable Cloud Auth (fonctionne sur lovable.app)
   * 2. Si VITE_USE_NATIVE_OAUTH=true ou si Lovable échoue → Supabase OAuth natif
   *    (fonctionne sur Vercel, Railway, Render, VPS, etc.)
   */
  const go = async (provider: "google" | "github" | "apple") => {
    if (!agree) { setAgreeErr(true); toast.error("Acceptez d'abord les conditions d'utilisation"); return; }
    setBusy(provider);

    // Sur déploiement externe, utiliser Supabase OAuth natif
    const useNative = import.meta.env["VITE_USE_NATIVE_OAUTH"] === "true";

    if (!useNative && provider !== "github") {
      // Lovable Cloud Auth (Google + Apple) — défaut sur lovable.app
      try {
        const r = await lovable.auth.signInWithOAuth(
          provider as "google" | "apple",
          provider === "google"
            ? { redirect_uri: window.location.origin, extraParams: { prompt: "select_account" } }
            : { redirect_uri: window.location.origin }
        );
        if (r.error) throw r.error;
        if (r.redirected) return; // Lovable redirige, OK
        toast.success("Bienvenue sur Free Gain");
        nav({ to: "/" });
        return;
      } catch {
        // Lovable indisponible → fallback Supabase natif
      }
    }

    // Supabase OAuth natif (Google, GitHub, Apple)
    // Nécessite : providers activés dans Supabase Auth + clés OAuth configurées dans Supabase
    const { error } = await supabase.auth.signInWithOAuth({
      provider: provider === "apple" ? "apple" : provider,
      options: {
        redirectTo: `${window.location.origin}/`,
        queryParams: provider === "google" ? { prompt: "select_account", access_type: "offline" } : undefined,
        scopes: provider === "github" ? "read:user user:email" : undefined,
      },
    });
    if (error) { setBusy(null); toast.error("Connexion impossible, réessayez."); }
    // Supabase redirige vers Google/GitHub, puis revient sur redirectTo
  };

  const resend = async () => {
    const mail = (awaiting ?? email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { toast.error("Entrez d'abord votre adresse e-mail"); return; }
    setBusy("email");
    const { error } = await supabase.auth.resend({ type: "signup", email: mail, options: { emailRedirectTo: window.location.origin } });
    setBusy(null);
    if (error) toast.error(signUpMessage(error));
    else toast.success("E-mail de confirmation renvoyé. Vérifiez aussi vos spams.");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const mail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { toast.error("Adresse e-mail invalide"); return; }
    if (mode === "reset") {
      setBusy("email");
      const { error } = await supabase.auth.resetPasswordForEmail(mail, { redirectTo: `${window.location.origin}/reset-password` });
      setBusy(null);
      if (error) toast.error("Envoi impossible, réessayez dans un instant.");
      else { toast.success("Lien de réinitialisation envoyé. Vérifiez votre boîte mail."); setMode("in"); }
      return;
    }
    if (pwd.length < 8) { toast.error("Le mot de passe doit contenir au moins 8 caractères"); return; }
    if (mode === "up" && !agree) { setAgreeErr(true); toast.error("Acceptez d'abord les conditions d'utilisation"); return; }
    setBusy("email");
    if (mode === "up") {
      const { data, error } = await supabase.auth.signUp({ email: mail, password: pwd, options: { emailRedirectTo: window.location.origin } });
      setBusy(null);
      if (error) { toast.error(signUpMessage(error)); return; }
      // Supabase ne renvoie pas d'erreur pour un e-mail déjà inscrit quand la confirmation est active : `identities` est alors vide.
      if (data.user && (data.user.identities?.length ?? 1) === 0) { toast.error("Un compte existe déjà avec cet e-mail. Connectez-vous."); setMode("in"); return; }
      if (!data.session) { setAwaiting(mail); toast.success("Compte créé ! Ouvrez le lien reçu par e-mail (regardez aussi les spams), puis connectez-vous."); setMode("in"); }
      return;
    }
    const { error } = await supabase.auth.signInWithPassword({ email: mail, password: pwd });
    setBusy(null);
    if (error) toast.error(/confirm/i.test(error.message) ? "Confirmez d'abord votre e-mail via le lien reçu." : "E-mail ou mot de passe incorrect.");
    else toast.success("Bienvenue sur Free Gain");
  };

  if (gateStep !== "auth") {
    return (
      <div className="mx-auto min-h-screen max-w-md border-x">
        <header className="glass grid grid-cols-[auto_1fr_auto] border-b">
          <Link to="/" className="flex items-center border-r px-4 py-4"><Logo size={22} /></Link>
          <span className="flex items-center justify-center gap-1.5 text-sm"><Globe className="size-4" />Français</span>
          <button onClick={() => toast("Assistance : WhatsApp +225 07 00 00 00")} className="border-l px-4 text-sm">Assistance</button>
        </header>

        <section className="bg-hero relative m-3 overflow-hidden rounded-3xl border shadow-card rise">
          <img src={fox} alt="Renard Free Gain" className="animate-float absolute -right-3 bottom-0 size-36 object-cover" />
          <div className="relative p-5 pr-32">
            <div className="eyebrow">Bienvenue</div>
            <h1 className="font-display mt-1 text-[26px] font-bold leading-[1.05]">
              {gateStep === "phone" ? <>Commencez avec votre <span className="text-grad">numéro.</span></> : <>Confirmation en <span className="text-grad">cours.</span></>}
            </h1>
            <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-semibold">
              {["Accès personnel", "Parcours sécurisé", "Free Gain"].map((t) => (
                <span key={t} className="rounded-full border bg-card px-2 py-1">{t}</span>
              ))}
            </div>
          </div>
        </section>

        <div className="space-y-4 p-5">
          {gateStep === "phone" ? (
            <>
              <div>
                <h2 className="text-lg font-semibold">Votre numéro de téléphone</h2>
                <p className="mt-1 text-sm text-muted-foreground">Saisissez votre numéro à 10 chiffres pour continuer vers les options de connexion.</p>
              </div>
              <form onSubmit={continueFromPhone} className="space-y-3">
                <label className="block">
                  <span className="mb-1.5 block text-xs text-muted-foreground">Numéro de téléphone</span>
                  <div className="flex h-12 items-center gap-2 rounded-xl border bg-card px-3 focus-within:border-primary">
                    <Phone className="size-4 shrink-0 text-muted-foreground" />
                    <span className="border-r pr-2 text-sm font-semibold">+225</span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      maxLength={10}
                      required
                      placeholder="0700000000"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      className="min-w-0 flex-1 bg-transparent text-sm outline-hidden"
                    />
                  </div>
                </label>
                <button type="submit" className="press flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
                  Continuer
                </button>
              </form>
            </>
          ) : (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Phone className="size-6" />
              </div>
              <div>
                <h2 className="text-lg font-semibold">Code de confirmation</h2>
                <p className="mt-1 text-sm text-muted-foreground">Confirmation du numéro +225 {phoneNumber}</p>
              </div>
              <div className="flex justify-center gap-2" aria-label="Code de confirmation">
                {autoCode.split("").map((digit, index) => (
                  <span key={index} className="flex size-11 items-center justify-center rounded-xl border bg-card text-xl font-bold">
                    {digit}
                  </span>
                ))}
              </div>
              <div className="flex items-center justify-center gap-2 text-sm text-primary" role="status">
                <CheckCircle2 className="size-4" />
                Numéro confirmé
              </div>
              <p className="text-xs text-muted-foreground">Vous allez être redirigé vers les options de connexion…</p>
              <button type="button" onClick={() => { setGateStep("phone"); setAutoCode(""); }}
                className="mx-auto flex items-center gap-2 py-2 text-sm text-muted-foreground underline">
                <ArrowLeft className="size-4" /> Modifier le numéro
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto min-h-screen max-w-md border-x">
      <header className="glass grid grid-cols-[auto_1fr_auto] border-b">
        <Link to="/" className="flex items-center border-r px-4 py-4"><Logo size={22} /></Link>
        <span className="flex items-center justify-center gap-1.5 text-sm"><Globe className="size-4" />Français</span>
        <button onClick={() => toast("Assistance : WhatsApp +225 07 00 00 00")} className="border-l px-4 text-sm">Assistance</button>
      </header>

      <section className="bg-hero relative m-3 overflow-hidden rounded-3xl border shadow-card rise">
        <img src={fox} alt="Renard Free Gain" className="animate-float absolute -right-3 bottom-0 size-36 object-cover" />
        <div className="relative p-5 pr-32">
          <div className="eyebrow">Bienvenue</div>
          <h1 className="font-display mt-1 text-[26px] font-bold leading-[1.05]">Connectez-vous en <span className="text-grad">un geste.</span></h1>
          <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-semibold">
            {["5 000 F au 1er dépôt", "500 F / jour", "Cashback 80 %"].map((t) => (
              <span key={t} className="rounded-full border bg-card px-2 py-1">{t}</span>
            ))}
          </div>
        </div>
      </section>

      <div className="space-y-3 p-5">
        {/* Google — bouton officiel Google Identity Guidelines */}
        <button
          onClick={() => void go("google")}
          disabled={!!busy}
          className="press relative flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-[#747775] bg-[#131314] text-sm font-medium text-[#E3E3E3] disabled:opacity-60"
        >
          {busy === "google"
            ? <Loader2 className="absolute left-4 size-[18px] animate-spin" />
            : <span aria-hidden="true" className="absolute left-4 size-[18px]" dangerouslySetInnerHTML={{ __html: G }} />}
          Continuer avec Google
        </button>

        {/* GitHub */}
        <button
          onClick={() => void go("github")}
          disabled={!!busy}
          className="press relative flex h-12 w-full items-center justify-center gap-3 rounded-xl border bg-[#24292F] text-sm font-medium text-white disabled:opacity-60"
        >
          {busy === "github"
            ? <Loader2 className="absolute left-4 size-[18px] animate-spin" />
            : <span aria-hidden="true" className="absolute left-4 size-[18px] text-white" dangerouslySetInnerHTML={{ __html: GH }} />}
          Continuer avec GitHub
        </button>

        {/* Apple */}
        <button
          onClick={() => void go("apple")}
          disabled={!!busy}
          className="press relative flex h-12 w-full items-center justify-center rounded-xl bg-white text-sm font-medium text-black disabled:opacity-60"
        >
          {busy === "apple" && <Loader2 className="absolute left-4 size-[18px] animate-spin" />}
          🍎 Continuer avec Apple
        </button>

        <div className="flex items-center gap-3 py-1 text-[11px] uppercase tracking-wider text-muted-foreground">
          <span className="h-px flex-1 bg-border" />ou par e-mail<span className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={submit} className="space-y-2.5">
          {mode !== "reset" && (
            <div className="grid grid-cols-2 gap-1 rounded-xl border p-1 text-sm">
              {([ ["in", "Connexion"], ["up", "Inscription"] ] as const).map(([k, l]) => (
                <button key={k} type="button" onClick={() => setMode(k)}
                  className={cn("press rounded-lg py-2", mode === k ? "bg-foreground font-semibold text-background" : "text-muted-foreground")}>
                  {l}
                </button>
              ))}
            </div>
          )}
          {mode === "reset" && <p className="text-sm text-muted-foreground">Entrez votre e-mail : nous vous envoyons un lien pour choisir un nouveau mot de passe.</p>}

          <label className="block">
            <span className="sr-only">Adresse e-mail</span>
            <div className="flex h-12 items-center gap-2 rounded-xl border bg-card px-3 focus-within:border-primary">
              <Mail className="size-4 shrink-0 text-muted-foreground" />
              <input type="email" autoComplete="email" inputMode="email" required placeholder="Adresse e-mail"
                value={email} onChange={(e) => setEmail(e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm outline-hidden" />
            </div>
          </label>

          {mode !== "reset" && (
            <label className="block">
              <span className="sr-only">Mot de passe</span>
              <div className="flex h-12 items-center gap-2 rounded-xl border bg-card px-3 focus-within:border-primary">
                <input type={show ? "text" : "password"}
                  autoComplete={mode === "up" ? "new-password" : "current-password"}
                  required minLength={8}
                  placeholder={mode === "up" ? "Mot de passe (8 caractères min.)" : "Mot de passe"}
                  value={pwd} onChange={(e) => setPwd(e.target.value)}
                  className="min-w-0 flex-1 bg-transparent text-sm outline-hidden" />
                <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  className="shrink-0 text-muted-foreground">
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </label>
          )}

          <button type="submit" disabled={!!busy}
            className="press flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60">
            {busy === "email" && <Loader2 className="size-4 animate-spin" />}
            {mode === "in" ? "Se connecter" : mode === "up" ? "Créer mon compte" : "Envoyer le lien"}
          </button>

          <div className="text-center text-xs">
            {mode === "in"
              ? <div className="space-y-1.5">
                  <button type="button" onClick={() => setMode("reset")} className="block w-full text-muted-foreground underline">Mot de passe oublié ?</button>
                  {awaiting && <button type="button" onClick={() => void resend()} disabled={!!busy} className="block w-full text-primary underline disabled:opacity-60">Renvoyer l'e-mail de confirmation à {awaiting}</button>}
                </div>
              : mode === "reset"
              ? <button type="button" onClick={() => setMode("in")} className="text-muted-foreground underline">Retour à la connexion</button>
              : null}
          </div>
        </form>

        {/* Case à cocher CGU */}
        <div className="pt-2">
          <button type="button" role="checkbox" aria-checked={agree}
            onClick={() => { setAgree(!agree); setAgreeErr(false); }}
            className="flex items-start gap-3 text-left text-[13px] text-muted-foreground">
            <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors",
              agree && "border-primary bg-primary text-primary-foreground", agreeErr && "border-loss")}>
              {agree && <Check className="size-3.5" />}
            </span>
            <span>J'ai 18 ans ou plus et j'accepte les{" "}
              <Link to="/terms" className="text-foreground underline">conditions d'utilisation</Link>,
              la politique de confidentialité et les règles du{" "}
              <Link to="/terms" className="text-foreground underline">jeu responsable</Link>.
            </span>
          </button>
          {agreeErr && <span className="mt-1 block pl-8 text-xs text-loss">Vous devez accepter les conditions pour continuer.</span>}
        </div>

        {/* Avantages */}
        <div className="grid grid-cols-3 gap-2 pt-2 text-center text-[11px]">
          {[[Gift, "Bonus 5 000 F"], [Wallet, "Retrait dès 5 000 F"], [ShieldCheck, "Compte vérifié"]].map(([I, t]) => {
            const Icon = I as typeof Gift;
            return (
              <div key={t as string} className="rounded-xl border bg-card p-2.5">
                <Icon className="mx-auto size-4 text-primary" />
                <div className="mt-1">{t as string}</div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-3 divide-x rounded-xl border text-center text-xs">
          <Link to="/faq" className="py-3">FAQ</Link>
          <Link to="/terms" className="py-3">Conditions</Link>
          <Link to="/terms" className="py-3">Jeu responsable</Link>
        </div>
      </div>
    </div>
  );
}
