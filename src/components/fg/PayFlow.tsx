import { useEffect, useMemo, useRef, useState } from "react";
import { NumberField } from "@/components/fg/NumberField";
import { createPortal } from "react-dom";
import { ArrowLeft, Check, ChevronRight, Copy, ImageUp, Plus, Search, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { useStore } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { NETWORKS, useSettings, type NetworkId } from "@/lib/settings";
import { INVEST_DEFAULT_DURATION, INVEST_DURATIONS, investDurationLabel, type InvestDuration, MIN_DEPOSIT, MIN_WITHDRAW, CONFIRM_WITHDRAW_ABOVE, WELCOME_RATE, WELCOME_PERCENT, WELCOME_MIN_DEPOSIT, depositFee, depositNet, depositReviewLevel, needsExtraVerification, withdrawFee, withdrawNet } from "@/lib/rules";
import { PayLogo } from "./PayLogo";
import { Amount } from "./Amount";
import { KycForm } from "./KycForm";
import { cn } from "@/lib/utils";
import { compressImage } from "@/lib/image";
import { useServerFn } from "@tanstack/react-start";
import { startWaveCheckout } from "@/lib/wave.functions";
import { COUNTRIES, DEFAULT_COUNTRY, cleanLocalPhone, countryByCode, isAllowedPhone, showStoredPhone, storedPhone } from "@/lib/countries";

type Contact = { name: string; phone: string };
const BOOK = "fg-numbers";
const ME = "fg-my-number";
const readBook = (): Contact[] => { try { return JSON.parse(localStorage.getItem(BOOK) ?? "[]") as Contact[]; } catch { return []; } };
const showPhone = showStoredPhone;

type Step = "network" | "number" | "amount" | "identity" | "confirm" | "pay" | "done";

/** Step-by-step deposit / withdrawal flow: network → number → amount & recap → payment or identity → confirmation. */
/** " (15 %)" or " (200 F)" depending on how the admin configured the fee. */
const feeTag = (r: { mode: "percent" | "fixed"; value: number }) => (r.mode === "fixed" ? ` (${fmtF(r.value)})` : ` (${r.value} %)`);
export type Purpose = "wallet" | "battery" | "invest";
const PURPOSE_NAME: Record<Purpose, string> = { wallet: "Compte de jeu", battery: "Recharge batterie", invest: "Investissement" };
export function PayFlow({ mode, onClose, available, purpose = "wallet" }: { mode: "dep" | "wd"; onClose: () => void; available: number; purpose?: Purpose }) {
  const dep = mode === "dep";
  const [dur, setDur] = useState<InvestDuration>(INVEST_DEFAULT_DURATION);
  const settings = useSettings();
  const { session, profile, kyc, refresh } = useAuth();
  const { debit, credit } = useStore();
  const [step, setStep] = useState<Step>("network");
  const [net, setNet] = useState<NetworkId | null>(null);
  const [me, setMe] = useState("");
  const [book, setBook] = useState<Contact[]>([]);
  const [who, setWho] = useState<Contact | null>(null);
  const [typed, setTyped] = useState("");
  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  const [typedName, setTypedName] = useState("");
  const [q, setQ] = useState("");
  const [amt, setAmt] = useState(dep ? 5000 : 5000);
  const [ref, setRef] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [busy, setBusy] = useState(false);
  // Verrou immédiat (le « busy » de React arrive trop tard si on touche deux fois) : une demande ne part qu'une seule fois.
  const lock = useRef(false);
  const proofUrl = useMemo(() => (proof ? URL.createObjectURL(proof) : null), [proof]);
  useEffect(() => () => { if (proofUrl) URL.revokeObjectURL(proofUrl); }, [proofUrl]);
  const waveCheckout = useServerFn(startWaveCheckout);
  // Numéros mémorisés sur ce téléphone, séparés par compte. Le dernier utilisé (dépôt / retrait) est repris tout seul.
  const uid = session?.user.id ?? "";
  const meKey = `${ME}:${uid}`, bookKey = `${BOOK}:${uid}`, lastKey = `fg-last-${mode}:${uid}`;
  useEffect(() => {
    try { const m = localStorage.getItem(meKey) ?? ""; setMe(isAllowedPhone(m) ? m : ""); setBook((JSON.parse(localStorage.getItem(bookKey) ?? "[]") as Contact[]).filter((c) => isAllowedPhone(c.phone))); } catch { setBook([]); }
  }, [meKey, bookKey]);
  useEffect(() => {
    void db.from("payment_numbers").select("name, phone").then(({ data, error }) => { if (!error && data?.length) setBook((data as Contact[]).filter((c) => isAllowedPhone(c.phone))); });
  }, [uid]);
  const chooseNetwork = (id: NetworkId) => {
    setNet(id);
    try {
      const last = JSON.parse(localStorage.getItem(lastKey) ?? "null") as Contact | null;
      if (last?.phone && isAllowedPhone(last.phone)) { setWho(last); setStep("amount"); return; } // la flèche retour permet de changer de numéro
    } catch { /* rien */ }
    setStep("number");
  };
  const scroller = useRef<HTMLDivElement>(null);
  // Le fond ne défile plus derrière l'écran de paiement ; Échap ferme.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [onClose]);
  // Chaque nouvelle étape repart du haut de l'écran.
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, [step]);

  const acc = net ? settings.accounts[net] : null;
  const netName = NETWORKS.find((n) => n.id === net)?.name ?? "";
  const fee = dep ? depositFee(amt, settings.fees) : withdrawFee(amt, settings.fees);
  const nett = dep ? depositNet(amt, settings.fees) : withdrawNet(amt, settings.fees);
  const min = dep ? MIN_DEPOSIT : MIN_WITHDRAW;
  const verification = !dep && needsExtraVerification(amt);
  const filtered = useMemo(() => book.filter((c) => (c.name + c.phone).toLowerCase().includes(q.toLowerCase())), [book, q]);
  const back = () => setStep(step === "number" ? "network" : step === "amount" ? "number" : step === "identity" || step === "confirm" || step === "pay" ? "amount" : "network");

  const amtErr = amt < min ? `Minimum ${fmtF(min)}` : !dep && amt > available ? "Solde disponible insuffisant" : "";
  const pick = (c: Contact) => { try { localStorage.setItem(lastKey, JSON.stringify(c)); } catch { /* rien */ } setWho(c); setStep("amount"); };
  const submitTyped = () => {
    const local = cleanLocalPhone(typed, country);
    if (local.length !== country.digits) { toast.error(`Numéro à ${country.digits} chiffres requis (${country.name})`); return; }
    const p = storedPhone(local, country);
    const c = { name: typedName.trim() || (!me || p === me ? "Moi" : "Autre numéro"), phone: p };
    if (!me) { localStorage.setItem(meKey, p); setMe(p); }
    else if (p !== me && !book.some((b) => b.phone === p)) { if (book.length >= 3) { toast.error("3 numéros maximum. Supprimez-en un pour le remplacer."); return; } void db.from("payment_numbers").upsert({ phone: p, name: c.name }).then(({ error }) => { if (error) toast.error("Numéro non sauvegardé en ligne."); }); const nb = [c, ...book]; localStorage.setItem(bookKey, JSON.stringify(nb)); setBook(nb); }
    pick(c);
  };
  const remove = (p: string) => { void db.from("payment_numbers").delete().eq("phone", p).then(({ error }) => { if (error) toast.error("Suppression non enregistrée en ligne."); }); if (who?.phone === p) localStorage.removeItem(lastKey); const nb = book.filter((b) => b.phone !== p); localStorage.setItem(bookKey, JSON.stringify(nb)); setBook(nb); };

  const toRecap = async () => {
    if (amt < min) { toast.error(`Montant minimum ${fmtF(min)}`); return; }
    if (!dep && amt > available) { toast.error("Solde disponible insuffisant"); return; }
    if (verification && kyc !== "approved") {
      setBusy(true);
      const { error } = await db.rpc("require_withdrawal_identity");
      setBusy(false);
      if (error) { toast.error("Impossible d’activer la vérification, réessayez."); return; }
      void refresh();
      setStep("identity");
      return;
    }
    if (dep && net === "wave" && who && purpose === "wallet") { void payWave(); return; }
    if (dep && (!acc?.number)) { toast.error("Ce réseau n'a pas encore de compte de réception. Choisissez-en un autre."); return; }
    if (dep) setStep("pay");
    else if (!dep && amt >= CONFIRM_WITHDRAW_ABOVE) setStep("confirm");
    else void sendWithdrawal();
  };

  // Wave Business: open the Wave app to confirm; the deposit is credited automatically once Wave confirms.
  const payWave = async () => {
    if (!session || !who) { toast.error("Connectez-vous pour déposer"); return; }
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const r = await waveCheckout({ data: { amount: amt, phone: who.phone, origin: window.location.origin } });
      if (r.url) { window.location.href = r.url; return; }
      if (r.error === "not_configured") { if (acc?.number) setStep("pay"); else toast.error("Paiement Wave pas encore activé."); }
      else if (acc?.number) setStep("pay"); else toast.error("Wave est indisponible pour le moment, réessayez.");
    } catch { if (acc?.number) setStep("pay"); else toast.error("Wave est indisponible pour le moment, réessayez."); }
    lock.current = false;
    setBusy(false);
  };

  // La capture est copiée en mémoire tout de suite : sur Android, le fichier de la galerie devient illisible plus tard (« Failed to fetch »).
  const pickProof = async (f: File) => {
    if (!(f.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif|gif|bmp)$/i.test(f.name))) { toast.error("Choisissez une image"); return; }
    if (f.size > 25 * 1024 * 1024) { toast.error("Image trop lourde (25 Mo maximum)"); return; }
    try {
      const buf = await f.arrayBuffer();
      setProof(new File([buf], f.name || "preuve.png", { type: f.type || "image/jpeg" }));
    } catch { toast.error("Impossible de lire l'image, choisissez-la à nouveau."); }
  };
  const sendDeposit = async () => {
    if (!session || !net || !who) return;
    if (!proof) { toast.error("Ajoutez la capture d'écran du paiement"); return; }
    if (ref.trim().length < 4) { toast.error("Indiquez la référence de transaction"); return; }
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    const path = `${session.user.id}/${Date.now()}-preuve.jpg`;
    const img = await compressImage(proof);
    // La capture doit passer : jusqu'à 3 essais, avec un type d'image sûr si le téléphone n'en donne pas.
    const ctype = img.type.startsWith("image/") ? img.type : "image/jpeg";
    let upErr: { message: string } | null = null;
    for (let i = 0; i < 3; i++) {
      const up = await supabase.storage.from("proofs").upload(path, new Blob([await img.arrayBuffer()], { type: i === 2 ? "image/jpeg" : ctype }), { contentType: i === 2 ? "image/jpeg" : ctype, upsert: true });
      upErr = up.error;
      if (!upErr) break;
      await new Promise((r) => setTimeout(r, 700 * (i + 1)));
    }
    if (upErr) { lock.current = false; setBusy(false); toast.error("Envoi de la capture impossible.", { description: /fetch|network/i.test(upErr.message) ? "Connexion instable : vérifiez votre réseau puis réessayez." : upErr.message }); return; }
    // « purpose » et « duration_days » ne sont envoyés que pour batterie / investissement : un dépôt normal marche même avant SQL-V12.
    const extra = purpose === "wallet" ? {} : { purpose, duration_days: purpose === "invest" ? dur : 90 };
    const { error } = await db.from("deposits").insert({ user_id: session.user.id, amount: amt, method: netName, account: who.phone, recipient_number: acc?.number ?? null, proof_path: path, reference: ref.trim().slice(0, 80), status: "pending", ...extra });
    setBusy(false);
    if (error) { lock.current = false; toast.error("Envoi impossible.", { description: /duplicate|already/i.test(error.message) ? "Cette référence de transaction a déjà été envoyée : votre dépôt est déjà en cours de validation." : error.message }); return; }
    setStep("done");
  };
  const sendWithdrawal = async () => {
    if (!session || !net || !who) return;
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    // Le montant est retiré du solde d'abord (réservé), puis la demande est enregistrée ; en cas d'échec il est rendu.
    if (!debit(amt, `Retrait ${netName}`, "withdraw")) { lock.current = false; setBusy(false); toast.error("Solde insuffisant ou compte pas encore chargé."); return; }
    const { error } = await db.from("withdrawals").insert({ user_id: session.user.id, amount: amt, method: netName, account: who.phone, recipient_name: who.name.slice(0, 60), status: verification ? "reviewing" : "pending" });
    setBusy(false);
    if (error) { lock.current = false; credit(amt, "Retrait annulé (remboursé)", "refund"); toast.error("Retrait impossible pour le moment.", { description: error.message }); return; }
    void refresh();
    setStep("done");
  };

  const needsConfirm = !dep && amt >= CONFIRM_WITHDRAW_ABOVE;
  const title = step === "network" ? (dep ? "Depuis quel réseau payez-vous ?" : "Vers quel réseau recevez-vous l'argent ?")
    : step === "number" ? (dep ? "Quel numéro souhaitez-vous débiter ?" : "Qui est le bénéficiaire ?")
    : step === "amount" ? (dep ? "Combien souhaitez-vous déposer ?" : "Combien souhaitez-vous retirer ?")
    : step === "identity" ? "Vérification pour ce retrait"
    : step === "confirm" ? "Confirmer le retrait"
    : step === "pay" ? "Effectuez le paiement" : dep ? "Demande enregistrée" : "Demande envoyée";
  const total = dep ? 5 : (verification || needsConfirm) ? 5 : 4;
  const stepNo = { network: 1, number: 2, amount: 3, identity: 4, confirm: 4, pay: 4, done: total }[step];

  const actionClass = cn("ink-btn !h-auto min-h-14 w-full !px-4 !py-3 text-center text-base font-bold disabled:cursor-not-allowed disabled:opacity-50", dep ? "bg-fg-red text-cream" : "bg-fg-green text-ink");
  const footerClass = "sticky bottom-0 z-10 -mx-4 bg-gradient-to-t from-cream via-cream to-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6";
  const networkAccent: Record<NetworkId, string> = { celpaid: "ring-fg-pink", orange: "ring-op-orange", mtn: "ring-op-mtn", moov: "ring-op-moov", wave: "ring-op-wave" };

  if (!mounted) return null;
  // Rendu dans <body> : sinon l'écran reste coincé sous la barre du bas et la bulle d'assistance (parent animé).
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={dep ? "Dépôt" : "Retrait"} className="fg-payflow fixed inset-0 z-[100] mx-auto overflow-hidden bg-cream text-ink">
    <div ref={scroller} className="flex h-full flex-col overflow-y-auto overscroll-contain">
      <div className="relative shrink-0 border-b-2 border-edge bg-ink px-5 pb-6 pt-[max(1.25rem,env(safe-area-inset-top))] text-cream" style={{ boxShadow: "0 6px 0 var(--fg-red)" }}>
        <div className="flex items-center justify-between">
          {step !== "network" && step !== "done" ? <button aria-label="Retour" onClick={back} className="press ink-card flex size-11 items-center justify-center !rounded-full bg-cream text-ink"><ArrowLeft className="size-5" /></button> : <span />}
          <button aria-label="Fermer" onClick={onClose} className="press ink-card flex size-11 items-center justify-center !rounded-full bg-cream text-ink"><X className="size-5" /></button>
        </div>
        <div className="mt-5 flex gap-1.5" aria-label={`Étape ${stepNo} sur ${total}`}>{Array.from({ length: total }).map((_, i) => <span key={i} className={cn("h-3 flex-1 rounded-full border-2 border-edge transition-colors", i < stepNo ? "bg-fg-yellow" : "bg-cream/25")} />)}</div>
        <div className="mt-4 text-[10px] font-bold uppercase tracking-widest text-cream/75">{dep ? "Dépôt" : "Retrait"} · {PURPOSE_NAME[purpose]} · étape {stepNo}/{total}</div>
        <h2 className="mt-2 font-display text-[clamp(26px,7vw,34px)] font-extrabold leading-[1.08] tracking-tight rise" key={step}>{title}</h2>
      </div>

      <div className="flex-1 space-y-4 px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-7">
        {step === "network" && NETWORKS.filter((n) => settings.accounts[n.id]?.enabled !== false).map((n, i) => {
          const on = settings.accounts[n.id]?.enabled !== false;
          return (
            <button key={n.id} disabled={!on} onClick={() => chooseNetwork(n.id)} style={{ animationDelay: `${i * 50}ms` }}
              aria-pressed={net === n.id} className={cn("press rise ink-card grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-4 text-left", net === n.id && "ring-4", net === n.id && networkAccent[n.id], !on && "opacity-50")}>
              <span className="overflow-hidden rounded-full border-2 border-edge bg-cream"><PayLogo id={n.id} size={56} /></span>
              <span className="min-w-0"><span className="block font-display text-lg font-extrabold">{n.name}</span><span className={cn("block truncate text-sm", on ? "text-muted-foreground" : "text-loss")}>{on ? (dep ? `Payer depuis ${n.name}` : `Recevoir sur ${n.name}`) : "Indisponible"}</span></span>
              <ChevronRight className="size-6 text-foreground" />
            </button>
          );
        })}

        {step === "number" && <>
          {!dep && <label className="ink-card flex min-h-14 items-center gap-3 px-4"><Search className="size-5 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, numéro de téléphone…" aria-label="Rechercher un bénéficiaire" className="h-full min-w-0 flex-1 !border-0 !bg-transparent !shadow-none text-sm outline-hidden" /></label>}
          {me && <ContactRow c={{ name: "Moi", phone: me }} me onClick={() => pick({ name: "Moi", phone: me })} />}
          {filtered.map((c) => <ContactRow key={c.phone} c={c} onClick={() => pick(c)} onRemove={() => remove(c.phone)} />)}
          <div className="ink-card space-y-4 p-4">
            <div className="flex items-center gap-2 font-display text-base font-bold"><Plus className="size-4" />{me ? "Utiliser un autre numéro" : "Votre numéro mobile money"}</div>
            <div className="text-xs text-muted-foreground">{country.name} · {country.digits} chiffres</div>
            <div className="flex items-center gap-2 rounded-2xl border-2 border-edge bg-cream p-2">
              <select aria-label="Pays" value={country.code} onChange={(e) => { setCountry(countryByCode(e.target.value)); setTyped(""); }} className="num min-h-11 shrink-0 rounded-full border-2 border-edge bg-fg-yellow px-2 text-sm font-bold text-ink">
                {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.flag} +{c.dial}</option>)}
              </select>
              <input inputMode="tel" aria-label="Numéro" value={typed} onChange={(e) => setTyped(cleanLocalPhone(e.target.value, country))} onKeyDown={(e) => { if (e.key === "Enter") submitTyped(); }} placeholder={country.code === "CI" ? "07 00 00 00 00" : "Numéro local"} className="num h-12 w-full min-w-0 !border-0 !bg-transparent px-1 !shadow-none text-base font-bold outline-hidden" />
            </div>
            {!dep && me && <input value={typedName} onChange={(e) => setTypedName(e.target.value)} placeholder="Nom du bénéficiaire" aria-label="Nom du bénéficiaire" className="ink-card h-12 w-full bg-cream px-3 text-base outline-hidden focus-visible:ring-2 focus-visible:ring-edge" />}
          </div>
          <div className={footerClass}><button onClick={submitTyped} className={actionClass}>Suivant<ChevronRight className="size-5" /></button></div>
        </>}

        {step === "amount" && <>
          <div className="ink-card p-4">
            <div className="eyebrow">Montant (min {fmtF(min)})</div>
            <div className="mt-3 flex items-baseline gap-2"><NumberField aria-label="Montant" blankZero value={amt} onValue={setAmt} className="num w-full min-w-0 !rounded-none !border-0 !bg-transparent !p-0 text-[clamp(36px,10vw,52px)] font-bold leading-tight !shadow-none outline-hidden" /><span className="num text-2xl font-bold text-foreground">F</span></div>
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">{(dep ? [3000, 5000, 10000, 20000] : [2000, 5000, 10000, 20000]).map((v) => <button key={v} onClick={() => setAmt(v)} aria-pressed={amt === v} className={cn("press ink-chip num min-h-11 px-2 text-xs font-bold", amt === v ? "bg-ink text-cream" : "bg-cream text-ink")}>{fmtF(v)}</button>)}</div>
            {dep && purpose === "invest" && <div className="mt-4 grid grid-cols-2 gap-2">{INVEST_DURATIONS.map((d) => <button key={d} onClick={() => setDur(d)} aria-pressed={dur === d} className={cn("press ink-chip num min-h-11 text-xs font-bold", dur === d ? "bg-ink text-cream" : "bg-cream text-ink")}>{investDurationLabel(d)}</button>)}</div>}
            {!dep && <div className="mt-3 text-xs text-muted-foreground">Solde disponible : <span className="num font-semibold text-foreground">{fmtF(available)}</span></div>}
          </div>
          <div className="ink-card divide-y-2 divide-edge/15 overflow-hidden text-sm">
            <Row k="Réseau" v={<span className="flex items-center gap-2">{net && <PayLogo id={net} size={22} />}{netName}</span>} />
            <Row k={dep ? "Numéro débité" : "Numéro destinataire"} v={<span className="num">{who ? showPhone(who.phone) : ""}</span>} />
            {!dep && <Row k="Bénéficiaire" v={who?.name ?? ""} />}
            {dep && <Row k="Compte de réception" v={acc?.number ? <span className="num">{acc.name ? `${acc.name} · ` : ""}{acc.number}</span> : <span className="text-loss">Non configuré</span>} />}
            <Row k="Montant" v={<span className="num">{fmtF(amt)}</span>} />
            <Row k={dep ? `Commission${feeTag(settings.fees.deposit)}` : `Frais${amt >= settings.fees.withdraw.from ? feeTag(settings.fees.withdraw) : ""}`} v={<span className="num text-amber">− {fmtF(fee)}</span>} />
            <Row k={dep ? "Montant crédité" : "Montant net reçu"} v={<span className="num font-bold text-gain">{fmtF(nett)}</span>} />
          </div>
          <p className="px-1 text-xs leading-relaxed text-muted-foreground">{dep && purpose === "battery" ? "Cette recharge sert uniquement à la batterie : jauge à 100 %, tours casino offerts et tours de roue. Elle n'ajoute pas d'argent au solde de jeu. " : dep && purpose === "invest" ? `Le montant net est placé directement en investissement (${investDurationLabel(dur)}), séparé du solde de jeu. ` : ""}{dep ? `${depositReviewLevel(amt) === "normal" ? "Procédure normale" : "Vérification supplémentaire"}. Le crédit est appliqué une seule fois, après validation.${purpose === "wallet" && !profile?.welcome_bonus && amt >= WELCOME_MIN_DEPOSIT ? (kyc === "approved" ? ` Bonus de bienvenue de ${fmtF(Math.floor(amt * WELCOME_RATE))} (${WELCOME_PERCENT} %) après validation, à jouer au casino.` : ` Pour recevoir ${WELCOME_PERCENT} % de bonus sur ce dépôt, confirmez d'abord votre pièce d'identité (Portefeuille).`) : ""}` : `${verification ? kyc === "approved" ? "Votre identité est déjà confirmée ; cette demande suivra une vérification supplémentaire. " : "Après confirmation, vous ajouterez votre pièce d’identité pour ce retrait. " : "Aucune pièce d’identité n’est demandée pour ce montant. "}Le montant est réservé dès l'envoi et remboursé si la demande est refusée.`}</p>
          {amtErr && <p role="alert" className="rounded-2xl border-2 border-fg-red bg-fg-red/10 p-3 text-sm font-bold text-loss">{amtErr}</p>}
          <div className={footerClass}>
          <button disabled={busy || !!amtErr} onClick={() => void toRecap()} className={actionClass}>{busy ? "Envoi…" : dep ? "Continuer vers le paiement" : `Confirmer le retrait de ${fmtF(amt)}`}</button>
          </div>
        </>}

        {step === "confirm" && <div className="space-y-4 rise">
          <div className="ink-card bg-fg-amber/15 p-4 sm:p-5">
            <div className="mb-3 flex items-center gap-3">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-fg-amber text-ink">
                <ShieldCheck className="size-6" />
              </span>
              <div>
                <div className="font-display text-lg font-extrabold">Confirmation requise</div>
                <div className="text-xs text-muted-foreground">Retrait de {fmtF(amt)} ou plus</div>
              </div>
            </div>
            <div className="ink-card space-y-3 bg-cream p-3 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Montant</span><span className="num font-bold">{fmtF(amt)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Frais</span><span className="num text-amber">-{fmtF(withdrawFee(amt, settings.fees))}</span></div>
              <div className="flex justify-between gap-2 border-t-2 border-edge/15 pt-3"><span className="font-semibold">Vous recevrez</span><span className="num font-bold text-gain">{fmtF(withdrawNet(amt, settings.fees))}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Réseau</span><span className="font-semibold">{netName}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Bénéficiaire</span><span className="num font-semibold">{who?.phone ?? ""}</span></div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Cette opération est irréversible une fois validée. Vérifiez attentivement le numéro bénéficiaire avant de confirmer.
            </p>
          </div>
          <div className={footerClass}>
          <button disabled={busy} onClick={() => void sendWithdrawal()}
            className={actionClass}>
            {busy ? "Envoi en cours…" : `Confirmer le retrait de ${fmtF(amt)}`}
          </button>
          </div>
          <button onClick={back} className="ink-btn w-full bg-cream text-sm text-ink">
            Modifier
          </button>
        </div>}

        {step === "identity" && <>
          <div className="ink-card flex gap-3 bg-fg-amber/15 p-4">
            <ShieldCheck className="size-6 shrink-0 text-foreground" />
            <div><div className="text-sm font-semibold">Une vérification uniquement pour ce montant</div><p className="mt-1 text-xs text-muted-foreground">Cette tentative dépasse le plafond sans vérification. Tant que votre identité n’est pas validée, tous les autres retraits sont également bloqués, même ceux de 1 000 ou 2 000 F.</p></div>
          </div>
          <KycForm onSubmitted={sendWithdrawal} submitLabel="Envoyer la pièce et le retrait" />
          {kyc === "pending" && <button disabled={busy} onClick={() => void sendWithdrawal()} className={actionClass}>{busy ? "Envoi…" : "Envoyer le retrait pour vérification"}</button>}
        </>}

        {step === "pay" && acc && <>
          <div className="ink-card crossmarks rise p-5 text-center">
            <span className="mx-auto block w-fit overflow-hidden rounded-full border-2 border-edge bg-cream"><PayLogo id={net!} size={64} /></span>
            <div className="mt-3 text-sm text-muted-foreground">Envoyez exactement</div>
            <Amount value={amt} className="num text-[clamp(32px,9vw,48px)] font-bold" />
            <div className="mt-3 text-sm text-muted-foreground">depuis votre compte {netName} au numéro</div>
            <button onClick={() => { void (navigator.clipboard?.writeText(acc.number) ?? Promise.reject()).then(() => toast.success("Numéro copié"), () => toast.error("Copie impossible : recopiez le numéro à la main")); }} className="press ink-chip num mx-auto mt-3 flex min-h-12 max-w-full items-center gap-2 bg-fg-yellow px-3 py-2 text-lg font-bold"><span>{acc.number}</span><Copy className="size-4" /></button>
            {acc.name && <div className="mt-1 text-sm">{acc.name}</div>}
          </div>
          <ol className="ink-card list-decimal space-y-3 p-5 pl-9 text-sm leading-relaxed text-muted-foreground marker:font-bold marker:text-foreground">
            <li>Ouvrez votre application {netName} et faites le transfert.</li>
            <li>Notez la référence de la transaction.</li>
            <li>Faites une capture d'écran de la confirmation.</li>
            <li>Revenez ici et envoyez-les ci-dessous.</li>
          </ol>
          <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Référence de transaction" aria-label="Référence de transaction" className="ink-card num h-14 w-full px-4 text-base outline-hidden focus-visible:ring-2 focus-visible:ring-edge" />
          <label className={cn("press ink-card flex min-h-20 cursor-pointer items-center justify-center gap-2 border-dashed p-4 text-center text-sm font-bold focus-within:ring-2 focus-within:ring-edge", proof ? "bg-fg-green/15 text-gain" : "bg-cream text-ink")}>
            {proofUrl ? <img src={proofUrl} alt="Aperçu de la capture" className="size-16 shrink-0 rounded-lg border-2 border-edge object-cover" /> : <ImageUp className="size-4" />}
            <span className="flex min-w-0 flex-col items-start text-left">{proof ? <><span className="flex items-center gap-1"><Check className="size-4" />Capture ajoutée</span><span className="text-[11px] font-semibold text-muted-foreground">Touchez pour la changer</span></> : "Ajouter la capture d'écran"}</span>
            <input type="file" accept="image/*" aria-label="Capture du paiement" className="sr-only" onChange={(e) => { const input = e.target; const f = input.files?.[0]; if (!f) return; void pickProof(f).finally(() => { input.value = ""; }); }} />
          </label>
          <p className="px-1 text-xs leading-relaxed text-muted-foreground">La capture d'écran du paiement et la référence sont obligatoires : sans elles, le dépôt ne peut pas être validé. Touchez une seule fois le bouton ; le dépôt n'est crédité qu'une seule fois.</p>
          <div className={footerClass}>
            <button disabled={busy || !proof || ref.trim().length < 4} onClick={sendDeposit} className={actionClass}>{busy ? "Envoi…" : "J'ai payé, envoyer la preuve"}</button>
          </div>
        </>}

        {step === "done" && <div className="rise space-y-5 pt-2">
          {/* Icône résultat */}
          <div className="flex flex-col items-center gap-3 pt-2">
            <div className="ink-card flex size-24 items-center justify-center !rounded-full bg-fg-green text-ink">
              <ShieldCheck className="size-12" />
            </div>
            <div className="text-center">
              <div className="font-display text-2xl font-extrabold tracking-tight">{dep ? "Demande envoyée" : "Retrait enregistré"}</div>
              <div className="mt-1 text-sm text-muted-foreground">
                {dep ? "En attente de vérification" : verification ? "Vérification d'identité en cours" : "En cours de traitement"}
              </div>
            </div>
          </div>

          {/* Récapitulatif */}
          <div className="ink-card divide-y-2 divide-edge/15 overflow-hidden">
            <div className="grid grid-cols-2 p-3.5">
              <span className="text-sm text-muted-foreground">Montant</span>
              <span className="num text-right font-bold">{fmtF(amt)}</span>
            </div>
            <div className="grid grid-cols-2 p-3.5">
              <span className="text-sm text-muted-foreground">Frais</span>
              <span className="num text-right text-amber">-{fmtF(fee)}</span>
            </div>
            <div className="grid grid-cols-2 p-3.5">
              <span className="text-sm font-semibold">{dep ? (purpose === "battery" ? "Recharge" : purpose === "invest" ? "Placé en investissement" : "Crédit attendu") : "Montant reçu"}</span>
              <span className="num text-right font-bold text-gain">{fmtF(nett)}</span>
            </div>
            <div className="grid grid-cols-2 p-3.5">
              <span className="text-sm text-muted-foreground">Réseau</span>
              <span className="text-right font-semibold">{netName}</span>
            </div>
            <div className="grid grid-cols-2 p-3.5">
              <span className="text-sm text-muted-foreground">{dep ? "Numéro débité" : "Bénéficiaire"}</span>
              <span className="num text-right">{showPhone(who?.phone ?? "")}</span>
            </div>
            <div className="grid grid-cols-2 items-center p-3.5">
              <span className="text-sm text-muted-foreground">Statut</span>
              <span className="ml-auto rounded-full border-2 border-edge bg-fg-amber px-2.5 py-1 text-xs font-bold text-ink">
                {dep ? "En attente" : verification ? "En vérification" : "En traitement"}
              </span>
            </div>
          </div>

          <p className="text-center text-xs text-muted-foreground">
            {dep
              ? (purpose === "battery" ? "Votre batterie sera rechargée après validation de votre paiement." : purpose === "invest" ? `${fmtF(nett)} seront placés en investissement après validation de votre paiement.` : `${fmtF(nett)} seront crédités après validation de votre paiement.`)
              : `Vous recevrez ${fmtF(nett)} sur votre ${netName} dès que le paiement est effectué.`}
          </p>
          <div className={footerClass}>
            <button onClick={onClose} className={actionClass}>Terminé</button>
          </div>
        </div>}
      </div>
    </div>
    </div>,
    document.body,
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] items-center gap-3 px-4 py-3.5"><span className="text-muted-foreground">{k}</span><span className="min-w-0 justify-self-end break-words text-right font-semibold [&_.num]:break-words">{v}</span></div>;
}
function ContactRow({ c, me, onClick, onRemove }: { c: Contact; me?: boolean; onClick: () => void; onRemove?: () => void }) {
  return (
    <div className="relative">
      <button onClick={onClick} className="press ink-card grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-4 pr-14 text-left">
        <span className={cn("flex size-12 items-center justify-center rounded-full border-2 border-edge text-lg font-bold", me ? "bg-fg-yellow text-ink" : "bg-cream text-ink")}>{c.name.slice(0, 1).toUpperCase()}</span>
        <span className="min-w-0"><span className="block truncate font-semibold">{c.name}</span><span className="num block text-sm text-muted-foreground">{showPhone(c.phone)}</span></span>
        {!onRemove && <ChevronRight className="size-5 text-muted-foreground" />}
      </button>
      {onRemove && <button aria-label={`Supprimer ${c.name}`} onClick={onRemove} className="press absolute right-2 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border-2 border-edge bg-cream text-ink"><X className="size-4" /></button>}
    </div>
  );
}
