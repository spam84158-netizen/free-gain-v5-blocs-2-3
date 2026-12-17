import { db } from "@/lib/db";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Phone, ArrowLeft, CheckCircle2, Volume2, VolumeX, ShieldCheck } from "lucide-react";
import { supabase, supabaseConfigured } from "@/lib/supabase/client";
import { toast } from "sonner";
import { Logo } from "@/components/fg/Logo";
import { lovable } from "@/lib/supabase/lovable-oauth";
import { useAuth } from "@/lib/auth";
import { clearSessionBackup } from "@/lib/session-backup";
import { isNewAccount } from "@/lib/welcome";
import { hasFrenchVoice, setVoiceWanted, speak, stopSpeaking, voiceAvailable, voiceWanted } from "@/lib/voice-guide";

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

type Step = "phone" | "code" | "auth" | "done";
const STEPS: Step[] = ["phone", "code", "auth", "done"];
const LABELS = ["Numéro", "Code", "Compte"];

type CountryCode = "+225" | "+221" | "+223" | "+226";

const PHONE_LENGTHS: Record<CountryCode, number> = {
  "+225": 10,
  "+221": 9,
  "+223": 8,
  "+226": 8,
};

// Ce que le guide dit (à voix haute et dans la bulle) à chaque étape.
const SAY: Record<Step, string> = {
  phone: "Bienvenue sur Free Gain. Choisissez votre indicatif, saisissez votre numéro puis touchez Continuer.",
  code: "Je vérifie votre numéro. Ne faites rien : le code de confirmation se remplit tout seul.",
  auth: "Dernière étape. Touchez Google ou GitHub pour choisir le compte qui gardera votre solde.",
  done: "Parfait, vous êtes connecté. Bienvenue sur Free Gain !",
};

// Pièces qui tombent en arrière-plan (valeurs fixes: même rendu serveur et navigateur).
const COINS = Array.from({ length: 14 }, (_, i) => ({
  x: `${(i * 37 + 6) % 96}%`, s: `${16 + ((i * 7) % 14)}px`, d: `${9 + ((i * 5) % 8)}s`, w: `${-((i * 3) % 11)}s`, dx: `${((i % 2 ? 1 : -1) * (14 + ((i * 9) % 40)))}px`,
}));
const SPARKS = Array.from({ length: 12 }, (_, n) => ({ n, c: ["var(--fg-yellow)", "var(--fg-red)", "var(--fg-green)", "var(--fg-blue)"][n % 4]! }));

/** Affiche le texte lettre par lettre, comme si le guide l'écrivait. */
function useTyped(text: string) {
  const [shown, setShown] = useState(text);
  useEffect(() => {
    setShown("");
    let i = 0;
    const t = window.setInterval(() => { i += 2; setShown(text.slice(0, i)); if (i >= text.length) window.clearInterval(t); }, 22);
    return () => window.clearInterval(t);
  }, [text]);
  return shown;
}


/** Sous-titre qui s'écrit une fois, lettre par lettre. */
function Typed({ text }: { text: string }) {
  const t = useTyped(text);
  return <>{t}</>;
}

// Phrases d'accroche qui s'écrivent, restent un instant, s'effacent, puis la suivante arrive (aucun chiffre ni gain annoncé).
const TAGLINES = ["Paris sportifs en direct.", "Casino original, vrais jeux.", "Un numéro, un seul compte.", "Bonus à découvrir chaque jour.", "Jouez avec mesure. 18+"];
function TypeLoop({ phrases }: { phrases: string[] }) {
  const [i, setI] = useState(0);
  const [n, setN] = useState(0);
  const [del, setDel] = useState(false);
  useEffect(() => {
    const full = phrases[i]!;
    let t: number;
    if (!del && n < full.length) t = window.setTimeout(() => setN(n + 1), 55);
    else if (!del) t = window.setTimeout(() => setDel(true), 1700);
    else if (n > 0) t = window.setTimeout(() => setN(n - 1), 26);
    else t = window.setTimeout(() => { setDel(false); setI((i + 1) % phrases.length); }, 250);
    return () => window.clearTimeout(t);
  }, [i, n, del, phrases]);
  const shown = phrases[i]!.slice(0, n);
  return <><span>{shown}</span><span className="caret" aria-hidden="true" /></>;
}

/**
 * Connexion en 3 étapes puis un écran « Terminé » :
 *  1. le numéro de téléphone ; 2. un code de confirmation automatique ; 3. le compte (Google ou GitHub), qui porte le solde.
 * Un guide (le renard) explique chaque étape à voix haute. Un numéro = un compte.
 */
function Login() {
  const nav = useNavigate();
  const { session } = useAuth();
  const [busy, setBusy] = useState<"google" | "github" | null>(null);
  const [gateStep, setGateStep] = useState<Step>("phone");
  const [phoneNumber, setPhoneNumber] = useState(() => safeGet("fg-last-phone"));
  const [countryCode, setCountryCode] = useState<CountryCode>(() => {
    const saved = safeGet("fg-country-code");
    return (["+225", "+221", "+223", "+226"].includes(saved)
      ? saved : "+225") as CountryCode;
  });
  const [autoCode, setAutoCode] = useState("");
  const [bad, setBad] = useState(false);

  // --- Guide vocal ---
  const [voiceOn, setVoiceOn] = useState(true);
  const [canTalk, setCanTalk] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [noFrench, setNoFrench] = useState(false);
  const [msg, setMsg] = useState(SAY.phone);
  const msgRef = useRef(msg);
  const startedRef = useRef(false);
  const typed = useTyped(msg);

  useEffect(() => {
    setVoiceOn(voiceWanted());
    const ok = voiceAvailable();
    setCanTalk(ok);
    if (ok) void hasFrenchVoice().then((fr) => setNoFrench(!fr));
    return () => stopSpeaking();
  }, []);

  const say = useCallback((text: string) => {
    msgRef.current = text;
    setMsg(text);
    void speak(text, (on) => { if (on) startedRef.current = true; setSpeaking(on); });
  }, []);

  // Une phrase par étape.
  useEffect(() => {
    // Retour de Google/GitHub : on ne rejoue pas l'accueil pendant que le numéro est vérifié.
    if (session && gateStep === "phone") return;
    // Nouveau compte : la page de bienvenue prend la parole, le guide de connexion se tait.
    if (gateStep === "done" && isNewAccount(session)) return;
    say(SAY[gateStep]);
  }, [gateStep, say, session]);

  // Les téléphones refusent la voix avant un premier toucher : on relit la consigne dès le premier geste.
  useEffect(() => {
    const first = () => { if (!startedRef.current && voiceWanted()) { void speak(msgRef.current, (on) => { if (on) startedRef.current = true; setSpeaking(on); }); } };
    window.addEventListener("pointerdown", first, { once: true, passive: true });
    return () => window.removeEventListener("pointerdown", first);
  }, []);

  const toggleVoice = () => {
    const next = !voiceOn;
    setVoiceOn(next);
    setVoiceWanted(next);
    if (next) void speak(msgRef.current, (on) => { if (on) startedRef.current = true; setSpeaking(on); });
    else setSpeaking(false);
  };

  // Connecté : on lie le numéro saisi au compte (si besoin), on affiche « Terminé » puis on entre.
  const claimedRef = useRef(false);
  useEffect(() => {
    if (!session || claimedRef.current) return;
    claimedRef.current = true;
    const p = safeGet("fg-pending-phone");
    if (!p) { nav({ to: "/" }); return; }
    void db.rpc("claim_phone", { _phone: p }).then(async ({ error }) => {
      safeDel("fg-pending-phone");
      if (error) {
        claimedRef.current = false;
        const m = /phone_taken/.test(error.message) ? "Ce numéro est déjà utilisé par un autre compte." : /phone_mismatch/.test(error.message) ? "Ce compte est lié à un autre numéro de téléphone." : "Numéro refusé, réessayez.";
        toast.error(m);
        await clearSessionBackup();
        await supabase.auth.signOut();
        setGateStep("phone");
        window.setTimeout(() => say(m + " Entrez un autre numéro."), 400);
        return;
      }
      setGateStep("done");
    });
  }, [session, nav, say]);

  useEffect(() => {
    if (gateStep !== "done") return;
    const t = window.setTimeout(() => nav({ to: "/" }), isNewAccount(session) ? 900 : 2400);
    return () => window.clearTimeout(t);
  }, [gateStep, nav, session]);

  useEffect(() => {
    if (gateStep !== "code") return;
    const timer = window.setTimeout(() => setGateStep("auth"), 2400);
    return () => window.clearTimeout(timer);
  }, [gateStep]);

  const continueFromPhone = (e: React.FormEvent) => {
    e.preventDefault();

    const digits = phoneNumber.replace(/\D/g, "");
    const requiredLength = PHONE_LENGTHS[countryCode];

    if (digits.length !== requiredLength) {
      setBad(true);
      window.setTimeout(() => setBad(false), 500);

      const m = digits.length === 0
        ? "Entrez d'abord votre numéro de téléphone."
        : `Ce numéro doit contenir ${requiredLength} chiffres. Vous en avez saisi ${digits.length}.`;

      say(m);
      toast.error(`Entrez un numéro national de ${requiredLength} chiffres.`);
      return;
    }

    const internationalPhone = `${countryCode}${digits}`;

    setPhoneNumber(digits);
    safeSet("fg-pending-phone", internationalPhone);
    safeSet("fg-last-phone", digits);
    safeSet("fg-country-code", countryCode);

    setAutoCode(String(Math.floor(100000 + Math.random() * 900000)));
    setGateStep("code");
  };

  const go = async (provider: "google" | "github") => {
    if (!supabaseConfigured) { toast("Aperçu de démonstration : la connexion n'est pas branchée ici."); say("Aperçu de démonstration : la connexion n'est pas branchée ici."); return; }
    setBusy(provider);
    say(provider === "google" ? "Ouverture de Google. Choisissez votre compte." : "Ouverture de GitHub. Autorisez l'accès.");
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
    if (error) { setBusy(null); toast.error("Connexion impossible", { description: error.message }); say("La connexion a échoué. Réessayez dans un instant."); }
  };

  const stepIndex = STEPS.indexOf(gateStep);
  const back = () => { setGateStep("phone"); setAutoCode(""); };
  const digitsCount = phoneNumber.replace(/\D/g, "").length;

  // Page sobre : ni barre d'en-tête, ni accès administrateur (réservé à /admin).
  return (
    <div className="fg-lg">
      <div className="fg-lg-bg" aria-hidden="true">
        <span className="fg-lg-orb a" /><span className="fg-lg-orb b" /><span className="fg-lg-orb c" />
        <span className="fg-lg-grid" />
        {COINS.map((c, i) => <span key={i} className="fg-lg-coin" style={{ "--x": c.x, "--s": c.s, "--d": c.d, "--w": c.w, "--dx": c.dx } as React.CSSProperties} />)}
      </div>

      <div className="fg-lg-brand">
        <span className="logo"><Logo size={30} /></span>
        <span className="fg-wordmark">FREE<span>GAIN</span></span>
      </div>
      <p className="fg-lg-tagline" aria-hidden="true"><TypeLoop phrases={TAGLINES} /></p>

      {/* Le guide : il parle et écrit la consigne de l'étape */}
      <div className="fg-lg-guide" role="status" aria-live="polite">
        <div className="fg-lg-avatar" data-speaking={speaking}>
          <Logo size={34} />
          <span className="fg-lg-wave" aria-hidden="true"><i /><i /><i /><i /></span>
        </div>
        <div className="fg-lg-bubble">
          {typed}{typed.length < msg.length && <span className="caret" aria-hidden="true" />}
        </div>
        {canTalk && (
          <button type="button" className="fg-lg-voice" onClick={toggleVoice} aria-pressed={voiceOn} aria-label={voiceOn ? "Couper la voix du guide" : "Activer la voix du guide"}>
            {voiceOn ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
          </button>
        )}
      </div>

      {canTalk && noFrench && voiceOn && (
        <p role="note" className="fg-lg-foot" style={{ maxWidth: 400 }}>Aucune voix française trouvée sur cet appareil: le guide reste écrit. Android: Réglages, Langue, Synthèse vocale, installez le français. iPhone: Réglages, Accessibilité, Contenu énoncé, Voix, Français. Puis rechargez la page.</p>
      )}

      <div className="fg-lg-card">
        {gateStep !== "done" && (
          <div className="fg-lg-steps" role="progressbar" aria-valuemin={1} aria-valuemax={3} aria-valuenow={Math.min(stepIndex + 1, 3)} aria-label="Étape de connexion">
            {LABELS.map((label, n) => (
              <span key={label} className="contents">
                <span className="fg-lg-node" data-on={n === stepIndex} data-done={n < stepIndex} title={label}>{n < stepIndex ? "✓" : n + 1}</span>
                {n < LABELS.length - 1 && <span className="fg-lg-link" data-on={n < stepIndex}><b /></span>}
              </span>
            ))}
          </div>
        )}

        {!supabaseConfigured && <p role="note" className="mb-3 rounded-xl border-2 border-edge bg-muted px-3 py-2 text-center text-xs text-muted-foreground">Aperçu de: la connexion n'est pas branchée ici.</p>}

        {gateStep === "phone" && (
          <form key="phone" onSubmit={continueFromPhone} className="fg-lg-step space-y-4">
            <div>
              <h1 className="fg-lg-title fg-lg-shine">Connexion</h1>
              <p className="fg-lg-sub"><Typed text="Entrez votre numéro de téléphone." /></p>
            </div>
            <div>
              <label className="fg-lg-field" data-bad={bad}>
                <span className="sr-only">Numéro de téléphone mobile</span>
                <Phone className="size-4 shrink-0 text-muted-foreground" />
                <select
                  aria-label="Indicatif du pays"
                  value={countryCode}
                  onChange={(e) => {
                    const next = e.target.value as CountryCode;
                    setCountryCode(next);
                    setPhoneNumber("");
                    safeSet("fg-country-code", next);
                  }}
                  className="max-w-[112px] border-r-2 border-edge bg-transparent pr-2 text-sm font-bold outline-none"
                >
                  <option value="+225">🇨🇮 +225</option>
                  <option value="+221">🇸🇳 +221</option>
                  <option value="+223">🇲🇱 +223</option>
                  <option value="+226">🇧🇫 +226</option>
                </select>
                <input
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={PHONE_LENGTHS[countryCode]}
                  placeholder={
                    countryCode === "+225" ? "0700000000"
                    : countryCode === "+221" ? "770000000"
                    : "70000000"
                  }
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, "").slice(0, PHONE_LENGTHS[countryCode]))}
                  className="num !min-h-0 min-w-0 flex-1 !border-0 bg-transparent !p-0 text-lg tracking-wider !shadow-none outline-none"
                />
              </label>
              <div className="fg-lg-dots" aria-hidden="true">{Array.from({ length: PHONE_LENGTHS[countryCode] }, (_, i) => <i key={i} data-on={i < digitsCount} />)}</div>
            </div>
            <button type="submit" className="fg-lg-go">Continuer</button>
          </form>
        )}

        {gateStep === "code" && (
          <div key="code" className="fg-lg-step">
            <h1 className="fg-lg-title fg-lg-shine">Code de confirmation</h1>
            <p className="fg-lg-sub num">{countryCode} {phoneNumber}</p>
            <div className="fg-lg-code mt-4" aria-label="Code de confirmation">
              {autoCode.split("").map((digit, index) => <span key={index} className="num" style={{ "--i": index } as React.CSSProperties}>{digit}</span>)}
            </div>
            <div className="fg-lg-check" role="status"><CheckCircle2 className="size-5" /> Code saisi automatiquement</div>
            <div className="fg-lg-bar" aria-hidden="true"><b /></div>
          </div>
        )}

        {gateStep === "auth" && (
          <div key="auth" className="fg-lg-step space-y-3">
            <div>
              <h1 className="fg-lg-title fg-lg-shine">Choisissez votre compte</h1>
              <p className="fg-lg-sub num">{countryCode} {phoneNumber}</p>
            </div>
            <button onClick={() => void go("google")} disabled={!!busy} className="fg-lg-oauth g">
              <span className="ico">{busy === "google" ? <Loader2 className="size-[18px] animate-spin" /> : <span aria-hidden="true" className="block size-[18px]" dangerouslySetInnerHTML={{ __html: G }} />}</span>
              Continuer avec Google
 </button>
            <button onClick={() => void go("github")} disabled={!!busy} className="fg-lg-oauth h">
              <span className="ico">{busy === "github" ? <Loader2 className="size-[18px] animate-spin" /> : <span aria-hidden="true" className="block size-[18px]" dangerouslySetInnerHTML={{ __html: GH }} />}</span>
              Continuer avec GitHub
 </button>
            <p className="flex items-center justify-center gap-1.5 pt-1 text-xs text-muted-foreground"><ShieldCheck className="size-3.5" /> Connexion sécurisée, nous ne voyons jamais votre mot de passe.</p>
          </div>
        )}

        {gateStep === "done" && (
          <div key="done" className="fg-lg-done" role="status">
            <div className="relative grid place-items-center">
              {SPARKS.map((s) => <span key={s.n} className="fg-lg-spark" style={{ "--n": s.n, "--c": s.c } as React.CSSProperties} aria-hidden="true" />)}
              <svg className="fg-lg-tick" viewBox="0 0 90 90" aria-hidden="true"><circle cx="45" cy="45" r="40" /><path d="M26 47 L40 61 L65 32" /></svg>
            </div>
            <h1 className="fg-lg-title fg-lg-shine">Terminé!</h1>
            <p className="fg-lg-sub"><Typed text="Votre compte est prêt. Nous ouvrons l'application…" /></p>
            <Link to="/" className="fg-lg-go mt-2 max-w-[260px]">Entrer maintenant</Link>
          </div>
        )}

        {(gateStep === "code" || gateStep === "auth") && (
          <button type="button" onClick={back} className="fg-lg-back"><ArrowLeft className="size-3.5" /> {gateStep === "code" ? "Modifier le numéro" : "Changer de numéro"}</button>
        )}
      </div>

      <p className="fg-lg-foot">
        <Link to="/terms" className="underline">Conditions</Link> · <Link to="/privacy-policy" className="underline">Confidentialité</Link> · <Link to="/faq" className="underline">FAQ</Link> · 18+
 </p>
    </div>
  );
}
