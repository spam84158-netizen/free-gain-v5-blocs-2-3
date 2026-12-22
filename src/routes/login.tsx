import { db } from "@/lib/db";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowLeft, Check, CheckCircle2, CheckSquare, Copy, Delete, Eye, EyeOff, Loader2, Lock, Mail, Phone, RefreshCw, Square } from "lucide-react";
import { supabase, supabaseConfigured } from "@/lib/supabase/client";
import { toast } from "sonner";
import { Logo } from "@/components/fg/Logo";
import { AuthIntro, Bolts, Wordmark } from "@/components/fg/AuthScene";
import { lovable } from "@/lib/supabase/lovable-oauth";
import { startGoogleDirect, finishGoogleDirect } from "@/lib/google-direct";
import { useAuth } from "@/lib/auth";
import { clearSessionBackup } from "@/lib/session-backup";
import { isNewAccount } from "@/lib/welcome";
import { BonusPromoSheet } from "@/components/fg/BonusPromo";
import { readCookieChoice } from "@/lib/cookie-consent";
import { cleanLocalPhone, COUNTRIES, countryByCode, storedPhone } from "@/lib/countries";
import { authMessage, cleanOtp, EXISTS_MESSAGE, OTP_LENGTH, otpMessage, readPending, RESEND_WAIT_S, savePending, suggestPassword } from "@/lib/auth-flow";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [
    { title: "Connexion — Christmas Free Gain" },
    { name: "description", content: "Connectez-vous à Christmas Free Gain avec votre email ou Google." },
    { property: "og:title", content: "Connexion — Christmas Free Gain" },
    { property: "og:description", content: "Pariez, jouez et gagnez avec Christmas Free Gain." },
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

/** gate : numéro à confirmer avant tout ; form : connexion / inscription ; newpw : nouveau mot de passe ; code : code reçu par e-mail ; phone, password : derniers réglages d'un compte. */
type Step = "gate" | "form" | "newpw" | "code" | "phone" | "password" | "done";
type Errors = { phone?: string | undefined; email?: string | undefined; pw?: string | undefined; code?: string | undefined; form?: string | undefined };

function Field({ icon, error, children }: { icon: React.ReactNode; error?: string | undefined; children: React.ReactNode }) {
  return (
    <div className="fga-group">
      {/* La clé relance la secousse à chaque nouvelle erreur, sans recréer le champ. */}
      <label className="fga-field" data-bad={!!error}>{icon}{children}</label>
      {error && <p className="fga-err" role="alert"><AlertCircle />{error}</p>}
    </div>
  );
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

/** Cases du code reçu par e-mail : le clavier du téléphone ne s'ouvre pas ; coller et remplissage automatique restent possibles. */
function CodeCells({ value, error, onChange }: { value: string; error?: string | undefined; onChange: (v: string) => void }) {
  return (
    <div className="fga-code">
      <label className="fga-cells" data-bad={!!error}>
        {Array.from({ length: Math.max(OTP_LENGTH, value.length) }, (_, i) => <span key={i} aria-hidden="true" data-on={i === value.length}>{value[i] ?? ""}</span>)}
        <input inputMode="none" autoComplete="one-time-code" aria-label="Code reçu par email" value={value} onChange={(e) => onChange(cleanOtp(e.target.value))} />
      </label>
      {error && <p className="fga-err" role="alert"><AlertCircle />{error}</p>}
    </div>
  );
}

/** Clavier à chiffres aux couleurs de l'application, posé en bas de l'écran. */
function CodeKeys({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const type = (d: string) => onChange(cleanOtp(value + d));
  const paste = () => {
    const fail = () => toast.error("Collage impossible : appuyez longuement sur les cases, puis « Coller ».");
    if (!navigator.clipboard?.readText) { fail(); return; }
    void navigator.clipboard.readText().then((t) => { const v = cleanOtp(t); if (v) onChange(v); else toast.error("Aucun code à coller."); }, fail);
  };
  return (
    <div className="fga-pad" role="group" aria-label="Clavier du code">
      {KEYS.map((d) => <button type="button" key={d} onClick={() => type(d)}>{d}</button>)}
      <button type="button" className="paste" onClick={paste}>Coller</button>
      <button type="button" onClick={() => type("0")}>0</button>
      <button type="button" className="del" onClick={() => onChange(value.slice(0, -1))} disabled={!value} aria-label="Effacer le dernier chiffre"><Delete /></button>
    </div>
  );
}

/** Mot de passe proposé : un toucher le place dans le champ. */
function Suggestion({ value, used, onUse, onNew }: { value: string; used: boolean; onUse: () => void; onNew: () => void }) {
  const copy = () => { void navigator.clipboard?.writeText(value).then(() => toast.success("Mot de passe copié"), () => toast.error("Copie impossible, notez-le.")); };
  return (
    <div className="fga-suggest">
      <div><small>{used ? "Mot de passe choisi : gardez-le" : "Mot de passe fort proposé"}</small><code>{value}</code></div>
      {used
        ? <button type="button" onClick={copy} aria-label="Copier le mot de passe"><Copy /></button>
        : <><button type="button" onClick={onNew} aria-label="Proposer un autre mot de passe"><RefreshCw /></button><button type="button" className="use" onClick={onUse}>Utiliser</button></>}
    </div>
  );
}

/** Demande au navigateur (Google) d'enregistrer le mot de passe. Sans effet s'il ne le permet pas. */
async function offerToSave(id: string, password: string) {
  try {
    const PC = (window as unknown as { PasswordCredential?: new (d: { id: string; password: string }) => Credential }).PasswordCredential;
    if (PC) await navigator.credentials.store(new PC({ id, password }));
  } catch { /* non pris en charge */ }
}

/**
 * Connexion et inscription sur une seule feuille (e-mail + mot de passe, Google ou GitHub).
 * On confirme d'abord le numéro de téléphone (un numéro = un compte) ; les autres pages s'ouvrent ensuite.
 * Nouveau mot de passe : e-mail + mot de passe voulu, puis code reçu par e-mail pour confirmer.
 */
function Login() {
  const nav = useNavigate();
  const { session } = useAuth();
  const [busy, setBusy] = useState<"google" | "github" | "form" | null>(null);
  const [step, setStep] = useState<Step>("gate");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [country, setCountry] = useState(() => countryByCode(safeGet("fg-last-country")));
  const [phone, setPhone] = useState(() => safeGet("fg-last-phone"));
  const fullPhone = storedPhone(phone, country);
  const phoneValid = phone.length === country.digits;
  const phoneError = `Entrez un numéro à ${country.digits} chiffres.`;
  const rememberPhone = () => { safeSet("fg-last-phone", phone); safeSet("fg-last-country", country.code); };
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [code, setCode] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [note, setNote] = useState("");
  const [keep, setKeep] = useState(true);
  const [phoneOk, setPhoneOk] = useState(false);
  // Code qui s'affiche et se remplit tout seul après le numéro (animation : aucun SMS, rien n'est vérifié).
  const [auto, setAuto] = useState<{ code: string; shown: number } | null>(null);
  useEffect(() => {
    if (!auto) return;
    const done = auto.shown >= auto.code.length;
    const t = window.setTimeout(() => {
      if (done) { setAuto(null); setPhoneOk(true); setStep("form"); } else setAuto({ ...auto, shown: auto.shown + 1 });
    }, done ? 900 : 260);
    return () => window.clearTimeout(t);
  }, [auto]);
  // Le code attendu confirme un nouveau mot de passe (et non une inscription).
  const [reset, setReset] = useState(false);
  // Pendant la confirmation d'un nouveau mot de passe, la session qui s'ouvre ne doit pas faire quitter la page.
  const holding = useRef(false);
  const [showPw, setShowPw] = useState(false);
  const [suggested, setSuggested] = useState("");
  const [sentAt, setSentAt] = useState(0);
  const [wait, setWait] = useState(0);
  // L'intro se joue une fois par visite, après la réponse sur les cookies.
  const [intro, setIntro] = useState<"wait" | "play" | "off">("wait");
  // Page « 200 % de bonus » : montrée une fois par session, aux visiteurs pas encore connectés.
  const [promo, setPromo] = useState(false);
  const closePromo = () => { try { sessionStorage.setItem("fg-promo200", "1"); } catch { /* ignore */ } setPromo(false); };

  const endIntro = () => { try { sessionStorage.setItem("fg-auth-intro", "1"); } catch { /* ignore */ } setIntro("off"); };

  useEffect(() => {
    setSuggested(suggestPassword());
    try { setPromo(sessionStorage.getItem("fg-promo200") !== "1"); } catch { /* ignore */ }
    let seen = false;
    try { seen = sessionStorage.getItem("fg-auth-intro") === "1"; } catch { /* ignore */ }
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const hash = new URLSearchParams(window.location.hash.slice(1));
    if (seen || calm || hash.size > 0 || readPending()) setIntro("off");
    else if (!supabaseConfigured || readCookieChoice() !== null) setIntro("play");
    // Lien de l'e-mail déjà utilisé ou expiré.
    if (hash.get("error_code") === "otp_expired") {
      setErrors({ form: "Ce lien de confirmation a expiré ou a déjà été utilisé. Saisissez le code reçu, ou connectez-vous." });
      window.history.replaceState(null, "", window.location.pathname);
    }
    // Inscription interrompue (application fermée pour lire l'e-mail) : on revient sur la saisie du code.
    const p = readPending();
    if (p) { setEmail(p.email); setSentAt(p.sentAt); setReset(!!p.reset); setMode(p.reset ? "signin" : "signup"); setStep("code"); }
    void finishGoogleDirect().then((m) => { if (m) toast.error("Connexion Google impossible", { description: m }); });
  }, []);

  useEffect(() => {
    const left = () => Math.max(0, Math.ceil((sentAt + RESEND_WAIT_S * 1000 - Date.now()) / 1000));
    setWait(left());
    if (!sentAt) return;
    const t = window.setInterval(() => { const n = left(); setWait(n); if (!n) window.clearInterval(t); }, 500);
    return () => window.clearInterval(t);
  }, [sentAt]);

  /** Après le numéro : mot de passe proposé aux nouveaux comptes Google, puis entrée dans l'application. */
  const finishAccount = () => {
    const u = session?.user;
    const providers = (u?.app_metadata?.["providers"] as string[] | undefined) ?? [];
    if (u && isNewAccount(session) && providers.includes("google") && !providers.includes("email") && !u.user_metadata?.["fg_pw_set"]) {
      setPw(""); setErrors({}); setStep("password");
    } else setStep("done");
  };

  const claimPhone = async (p: string) => {
    const { error } = await db.rpc("claim_phone", { _phone: p });
    safeDel("fg-pending-phone");
    // Fonction absente de la base, ou qui n'accepte que les numéros ivoiriens : on ne bloque pas le joueur.
    const otherCountry = p.startsWith("+") && !/phone_(taken|mismatch)/.test(error?.message ?? "");
    if (!error || error.code === "PGRST202" || otherCountry) { if (session) safeSet(`fg-phone-ok-${session.user.id}`, "1"); finishAccount(); return; }
    const m = /phone_taken/.test(error.message) ? "Ce numéro est déjà utilisé par un autre compte." : /phone_mismatch/.test(error.message) ? "Ce compte est lié à un autre numéro de téléphone." : "Numéro refusé, réessayez.";
    toast.error(m);
    // Compte neuf : il garde sa session et saisit un autre numéro. Ancien compte : on déconnecte.
    if (isNewAccount(session)) { setErrors({ phone: m }); setStep("phone"); return; }
    handled.current = false;
    await clearSessionBackup();
    await supabase.auth.signOut();
    setErrors({ form: m }); setStep("form");
  };

  // Connecté : on rattache le numéro, on termine le compte neuf, puis on entre.
  const handled = useRef(false);
  useEffect(() => {
    if (!session) { handled.current = false; return; }
    if (holding.current || handled.current) return;
    handled.current = true;
    savePending(null); setBusy(null); endIntro();
    // Compte neuf : le numéro confirmé à l'entrée lui est rattaché, on ne le redemande pas.
    const p = safeGet("fg-pending-phone") || (isNewAccount(session) && phoneValid ? fullPhone : "");
    if (p) { void claimPhone(p); return; }
    if (!isNewAccount(session)) { nav({ to: "/" }); return; }
    if (safeGet(`fg-phone-ok-${session.user.id}`)) finishAccount(); else setStep("phone");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  useEffect(() => {
    if (step !== "done") return;
    const t = window.setTimeout(() => nav({ to: "/" }), 1100);
    return () => window.clearTimeout(t);
  }, [step, nav]);

  const switchMode = (m: "signin" | "signup") => { setMode(m); setErrors({}); setNote(""); setPw(""); setShowPw(false); };
  const applySuggestion = () => { setPw(suggested); setShowPw(true); setErrors((e) => ({ ...e, pw: undefined })); };

  const sent = (address: string, isReset = false) => {
    const now = Date.now();
    savePending({ email: address, sentAt: now, reset: isReset });
    setReset(isReset);
    setSentAt(now); setCode(""); setErrors({}); setStep("code");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const address = email.trim().toLowerCase();
    const found: Errors = {};
    if (!address) found.email = "Entrez votre adresse email.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) found.email = "Cette adresse email est incomplète.";
    if (!pw) found.pw = "Entrez votre mot de passe.";
    else if (mode === "signup" && pw.length < 8) found.pw = "Au moins 8 caractères, ou utilisez celui proposé.";
    setErrors(found); setNote("");
    if (Object.keys(found).length) return;
    if (!supabaseConfigured) { setErrors({ form: "Aperçu : la connexion n'est pas branchée ici." }); return; }
    setBusy("form");
    try {
      if (mode === "signup") {
        safeSet("fg-pending-phone", fullPhone); rememberPhone();
        const { data, error } = await supabase.auth.signUp({ email: address, password: pw, options: { emailRedirectTo: `${window.location.origin}/login` } });
        if (error) { safeDel("fg-pending-phone"); setErrors({ form: authMessage(error) }); return; }
        // Supabase ne signale pas un compte existant par une erreur : il renvoie un utilisateur sans identité, et n'envoie rien.
        if (data.user && data.user.identities?.length === 0) { safeDel("fg-pending-phone"); setMode("signin"); setStep("form"); setPw(""); setErrors({ form: EXISTS_MESSAGE }); return; }
        void offerToSave(address, pw);
        if (!data.session) sent(address);
        return;
      }
      safeDel("fg-pending-phone"); // connexion à un compte existant : le numéro n'est demandé qu'à la création
      const { error } = await supabase.auth.signInWithPassword({ email: address, password: pw });
      if (!error) return;
      if (error.code === "email_not_confirmed" || /email not confirmed/i.test(error.message)) {
        const r = await supabase.auth.resend({ type: "signup", email: address, options: { emailRedirectTo: `${window.location.origin}/login` } });
        sent(address);
        if (r.error) setErrors({ code: authMessage(r.error) });
        return;
      }
      setErrors({ form: authMessage(error) });
    } catch (err) {
      setErrors({ form: authMessage(err as Error) });
    } finally { setBusy(null); }
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length < OTP_LENGTH) { setErrors({ code: "Saisissez le code complet reçu par email." }); return; }
    setBusy("form"); setErrors({}); setNote("");
    holding.current = reset;
    const address = email.trim().toLowerCase();
    const { error } = await supabase.auth.verifyOtp({ email: address, token: code, type: reset ? "recovery" : "email" });
    if (error) { holding.current = false; setBusy(null); setErrors({ code: otpMessage(error, sentAt) }); return; }
    // Inscription : la session s'ouvre, l'effet ci-dessus prend la suite.
    if (!reset) { setBusy(null); return; }
    // Application fermée entre-temps : le mot de passe saisi est perdu, on le redemande sur sa propre page.
    if (pw.length < 8) { setBusy(null); savePending(null); setStep("password"); return; }
    const up = await supabase.auth.updateUser({ password: pw, data: { fg_pw_set: true } });
    setBusy(null); savePending(null);
    // Le code est bon mais le mot de passe est refusé : la session est ouverte, on en redemande un.
    if (up.error && up.error.code !== "same_password") { setErrors({ pw: authMessage(up.error) }); setStep("password"); return; }
    void offerToSave(address, pw);
    toast.success("Mot de passe enregistré", { description: "Utilisez-le à votre prochaine connexion." });
    setStep("done");
  };

  /** Envoie le code qui confirme un nouveau mot de passe. */
  const sendResetCode = async (address: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(address, { redirectTo: `${window.location.origin}/reset-password` });
    if (!error) sent(address, true);
    return error;
  };

  const askNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const address = email.trim().toLowerCase();
    const found: Errors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) found.email = "Entrez votre adresse email complète.";
    if (pw.length < 8) found.pw = "Au moins 8 caractères, ou utilisez celui proposé.";
    setErrors(found); setNote("");
    if (Object.keys(found).length) return;
    if (!supabaseConfigured) { setErrors({ form: "Aperçu : la connexion n'est pas branchée ici." }); return; }
    setBusy("form");
    const error = await sendResetCode(address);
    setBusy(null);
    if (error) setErrors({ form: authMessage(error) });
  };

  const resend = async () => {
    const address = email.trim().toLowerCase();
    setBusy("form"); setErrors({}); setNote("");
    const error = reset
      ? await sendResetCode(address)
      : (await supabase.auth.resend({ type: "signup", email: address, options: { emailRedirectTo: `${window.location.origin}/login` } })).error;
    setBusy(null);
    if (error) { setErrors({ code: authMessage(error) }); return; }
    if (!reset) sent(address);
    setNote("Nouveau code envoyé. Seul le dernier code reçu est valable. Regardez aussi les spams.");
  };

  const openNewPassword = () => { setErrors({}); setNote(""); setPw(""); setShowPw(false); setStep("newpw"); };
  const backToForm = () => { savePending(null); safeDel("fg-pending-phone"); setReset(false); setPw(""); setErrors({}); setNote(""); setStep(phoneOk ? "form" : "gate"); };

  const confirmPhone = () => {
    if (!phoneValid) { setErrors({ phone: phoneError }); return; }
    setErrors({}); rememberPhone();
    setAuto({ code: String(Math.floor(10000000 + Math.random() * 90000000)), shown: 0 });
  };

  const submitPhone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneValid) { setErrors({ phone: phoneError }); return; }
    setErrors({}); rememberPhone(); setBusy("form");
    void claimPhone(fullPhone).finally(() => setBusy(null));
  };

  const submitNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) { setErrors({ pw: "Au moins 8 caractères, ou utilisez celui proposé." }); return; }
    setBusy("form"); setErrors({});
    const { error } = await supabase.auth.updateUser({ password: pw, data: { fg_pw_set: true } });
    setBusy(null);
    if (error) { setErrors({ pw: authMessage(error) }); return; }
    if (session?.user.email) void offerToSave(session.user.email, pw);
    toast.success("Mot de passe enregistré");
    setStep("done");
  };

  const go = async (provider: "google" | "github") => {
    if (!supabaseConfigured) { toast("Aperçu : la connexion n'est pas branchée ici."); return; }
    if (mode === "signup") {
      safeSet("fg-pending-phone", fullPhone); rememberPhone();
    } else safeDel("fg-pending-phone");
    savePending(null);
    setErrors({}); setBusy(provider);
    if (provider === "google" && await startGoogleDirect()) return;
    const useNative = import.meta.env["VITE_USE_NATIVE_OAUTH"] === "true";
    if (!useNative && provider === "google") {
      try {
        const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin, extraParams: { prompt: "select_account" } });
        if (r.error) throw r.error;
        return;
      } catch { /* on tente la connexion native */ }
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/login`,
        ...(provider === "google" ? { queryParams: { prompt: "select_account", access_type: "offline" } } : {}),
        ...(provider === "github" ? { scopes: "read:user user:email" } : {}),
      },
    });
    if (error) { setBusy(null); toast.error("Connexion impossible", { description: error.message }); }
  };

  const title = step === "newpw" ? "Nouveau mot de passe." : step === "code" ? "Vérifiez vos emails." : step === "phone" ? "Votre numéro." : step === "password" ? "Un mot de passe." : step === "done" ? "Bienvenue." : step === "gate" ? "Votre numéro." : mode === "signup" ? "Créez votre compte." : "Bon retour.";
  const subtitle = step === "newpw" ? "Un code par email le confirmera." : step === "code" ? "Le code de confirmation vient de partir." : step === "phone" ? "Un numéro, un seul compte." : step === "password" ? "Pour vous connecter aussi avec votre email." : step === "done" ? "Nous ouvrons l'application…" : step === "gate" ? "Confirmez-le pour continuer." : mode === "signup" ? "Choisissez votre méthode d'inscription." : "Reprenez là où vous vous êtes arrêté.";

  const mainButton = (label: string, disabled = false) => (
    <button type="submit" className="fga-btn" data-busy={busy === "form"} disabled={!!busy || disabled} aria-label={label}>
      {busy === "form" ? <Loader2 className="spin" /> : label}
    </button>
  );

  const phoneField = (
    <Field icon={<Phone />} error={errors.phone}>
      <select className="pre" aria-label="Pays" value={country.code} onChange={(e) => { setCountry(countryByCode(e.target.value)); setPhone(""); setErrors({}); }}>
        {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.flag} +{c.dial}</option>)}
      </select>
      <input type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="Numéro de téléphone" aria-label="Numéro de téléphone" value={phone} onChange={(e) => { setPhone(cleanLocalPhone(e.target.value, country)); setErrors((x) => ({ ...x, phone: undefined })); }} />
    </Field>
  );

  const passwordField = (isNew: boolean) => (
    <Field icon={<Lock />} error={errors.pw}>
      <input type={showPw ? "text" : "password"} name={isNew ? "new-password" : "password"} autoComplete={isNew ? "new-password" : "current-password"} placeholder="Mot de passe" aria-label="Mot de passe" value={pw} onChange={(e) => { setPw(e.target.value); setErrors((x) => ({ ...x, pw: undefined })); }} />
      <button type="button" className="eye" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? "Masquer le mot de passe" : "Afficher le mot de passe"}>{showPw ? <Eye /> : <EyeOff />}</button>
    </Field>
  );

  const suggestion = <Suggestion value={suggested} used={pw === suggested} onUse={applySuggestion} onNew={() => setSuggested(suggestPassword())} />;

  const methods = (
    <>
                <form onSubmit={submit} noValidate autoComplete="on">
                  <Field icon={<Mail />} error={errors.email}>
                    <input type="email" name="email" autoComplete="username" placeholder="Adresse email" aria-label="Adresse email" value={email} onChange={(e) => { setEmail(e.target.value); setErrors((x) => ({ ...x, email: undefined })); }} />
                  </Field>
                  {passwordField(mode === "signup")}
                  {mode === "signup" && suggestion}
                  <div className="fga-row">
                    <button type="button" role="checkbox" aria-checked={keep} className="fga-check" onClick={() => setKeep((v) => !v)}>{keep ? <CheckSquare /> : <Square />}Rester connecté</button>
                  </div>
                  {errors.form && <p className="fga-err" role="alert"><AlertCircle />{errors.form}</p>}
                  {note && <p className="fga-note" role="status">{note}</p>}
                  {mainButton(mode === "signup" ? "Créer mon compte" : "Se connecter")}
                </form>
                {mode === "signin" && <button type="button" className="fga-alt" onClick={openNewPassword}><Lock />Mot de passe oublié ? En créer un nouveau</button>}
                <div className="fga-or"><span>ou continuer avec</span></div>
                <div className="fga-social">
                  <button type="button" onClick={() => void go("google")} disabled={!!busy}>{busy === "google" ? <Loader2 className="spin" /> : <i aria-hidden="true" dangerouslySetInnerHTML={{ __html: G }} />}Google</button>
                  <button type="button" onClick={() => void go("github")} disabled={!!busy}>{busy === "github" ? <Loader2 className="spin" /> : <i aria-hidden="true" dangerouslySetInnerHTML={{ __html: GH }} />}GitHub</button>
                </div>
    </>
  );

  return (
    <div className="fga" data-step={step} data-in={intro === "off"} data-leave={step === "done"}>
      {intro !== "off" && <AuthIntro play={intro === "play"} onDone={endIntro} />}
      {promo && !session && intro === "off" && <BonusPromoSheet onContinue={closePromo} />}

      <header className="fga-head">
        <Bolts />
        <div className="fga-brand"><Logo size={34} /><Wordmark /></div>
        <h1 key={title}>{title}</h1>
        <p>{subtitle}</p>
      </header>

      <main className="fga-sheet">
        {!supabaseConfigured && <p role="note" className="fga-note">Aperçu : la connexion n'est pas branchée ici.</p>}

        {step === "gate" && (
          <div key={auto ? "auto" : "gate"} className="fga-step">
            {auto ? (
              <div className="fga-auto" role="status">
                <p className="fga-text">{auto.shown >= auto.code.length ? "Numéro confirmé" : "Confirmation du numéro…"}</p>
                <div className="fga-cells">{auto.code.split("").map((c, i) => <span key={i} data-on={i === auto.shown}>{i < auto.shown ? c : ""}</span>)}</div>
                {auto.shown >= auto.code.length && <CheckCircle2 />}
              </div>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); confirmPhone(); }} noValidate>
                {phoneField}
                {errors.form && <p className="fga-err" role="alert"><AlertCircle />{errors.form}</p>}
                {mainButton("Confirmer le numéro")}
              </form>
            )}
          </div>
        )}

        {step === "form" && (
          <div key="form" className="fga-step">
            <div className="fga-tabs" role="tablist" data-mode={mode}>
              <span aria-hidden="true" />
              <button type="button" role="tab" aria-selected={mode === "signin"} onClick={() => switchMode("signin")}>Connexion</button>
              <button type="button" role="tab" aria-selected={mode === "signup"} onClick={() => switchMode("signup")}>Inscription</button>
            </div>
            {methods}
            <p className="fga-foot">
              {mode === "signup" ? "Déjà inscrit ?" : "Nouveau sur Free Gain ?"}{" "}
              <button type="button" className="fga-link" onClick={() => switchMode(mode === "signup" ? "signin" : "signup")}>{mode === "signup" ? "Se connecter" : "Créer un compte"}</button>
            </p>
          </div>
        )}

        {step === "newpw" && (
          <div key="newpw" className="fga-step">
            <p className="fga-text">Votre email, puis le mot de passe que vous voulez utiliser.</p>
            <form onSubmit={askNewPassword} noValidate autoComplete="on">
              <Field icon={<Mail />} error={errors.email}>
                <input type="email" name="email" autoComplete="username" placeholder="Adresse email" aria-label="Adresse email" value={email} onChange={(e) => { setEmail(e.target.value); setErrors((x) => ({ ...x, email: undefined })); }} />
              </Field>
              {passwordField(true)}
              {suggestion}
              {errors.form && <p className="fga-err" role="alert"><AlertCircle />{errors.form}</p>}
              {mainButton("Recevoir le code")}
            </form>
            <button type="button" className="fga-back" onClick={backToForm}><ArrowLeft />Retour à la connexion</button>
          </div>
        )}

        {step === "code" && (
          <div key="code" className="fga-step">
            <p className="fga-text">{reset ? "Si un compte existe, un code vient d’être envoyé à " : "Saisissez le code envoyé à "}<b>{email}</b></p>
            <form onSubmit={verify} noValidate>
              <CodeCells value={code} error={errors.code} onChange={(v) => { setCode(v); setErrors({}); }} />
              {note && <p className="fga-note" role="status">{note}</p>}
              {mainButton("Confirmer", code.length < OTP_LENGTH)}
            </form>
            <p className="fga-foot">
              Pas reçu ? <button type="button" className="fga-link" onClick={() => void resend()} disabled={!!busy || wait > 0}>{wait > 0 ? `Renvoyer dans ${wait} s` : "Renvoyer le code"}</button>
            </p>
            <button type="button" className="fga-back" onClick={backToForm}><ArrowLeft />Changer d'email</button>
            <CodeKeys value={code} onChange={(v) => { setCode(v); setErrors({}); }} />
          </div>
        )}

        {step === "phone" && (
          <form key="phone" className="fga-step" onSubmit={submitPhone} noValidate>
            <p className="fga-text">Dernière étape : votre numéro de téléphone.</p>
            {phoneField}
            {mainButton("Continuer")}
          </form>
        )}

        {step === "password" && (
          <form key="password" className="fga-step" onSubmit={submitNewPassword} noValidate>
            <p className="fga-text">Choisissez le mot de passe de <b>{session?.user.email}</b></p>
            <input type="email" autoComplete="username" value={session?.user.email ?? ""} readOnly hidden />
            {passwordField(true)}
            {suggestion}
            {mainButton("Enregistrer")}
            <button type="button" className="fga-back" onClick={() => setStep("done")}>Plus tard</button>
          </form>
        )}

        {step === "done" && (
          <div key="done" className="fga-step fga-done" role="status">
            <span className="fga-btn" data-busy="true"><Check /></span>
            <Link to="/" className="fga-link">Entrer maintenant</Link>
          </div>
        )}

        <p className="fga-legal"><Link to="/terms">Conditions</Link> · <Link to="/privacy-policy">Confidentialité</Link> · <Link to="/faq">FAQ</Link> · 18+</p>
      </main>
    </div>
  );
}
