import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Check, ChevronRight, Copy, ImageUp, Plus, Search, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { useStore } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { NETWORKS, useSettings, type NetworkId } from "@/lib/settings";
import { MIN_DEPOSIT, MIN_WITHDRAW, CONFIRM_WITHDRAW_ABOVE, WELCOME_BONUS, WELCOME_MIN_DEPOSIT, depositFee, depositNet, depositReviewLevel, needsExtraVerification, withdrawFee, withdrawNet } from "@/lib/rules";
import { PayLogo } from "./PayLogo";
import { Amount } from "./Amount";
import { KycForm } from "./KycForm";
import { cn } from "@/lib/utils";
import { compressImage } from "@/lib/image";
import { useServerFn } from "@tanstack/react-start";
import { startWaveCheckout } from "@/lib/wave.functions";

type Contact = { name: string; phone: string };
const BOOK = "fg-numbers";
const ME = "fg-my-number";
const readBook = (): Contact[] => { try { return JSON.parse(localStorage.getItem(BOOK) ?? "[]") as Contact[]; } catch { return []; } };
const cleanPhone = (v: string) => v.replace(/\D/g, "").slice(0, 10);
const showPhone = (p: string) => (p.length === 10 ? `+225 ${p.replace(/(\d{2})(?=\d)/g, "$1 ")}` : p);

type Step = "network" | "number" | "amount" | "identity" | "confirm" | "pay" | "done";

/** Step-by-step deposit / withdrawal flow: network → number → amount & recap → payment or identity → confirmation. */
/** " (15 %)" or " (200 F)" depending on how the admin configured the fee. */
const feeTag = (r: { mode: "percent" | "fixed"; value: number }) => (r.mode === "fixed" ? ` (${fmtF(r.value)})` : ` (${r.value} %)`);
export type Purpose = "wallet" | "battery" | "invest";
const PURPOSE_NAME: Record<Purpose, string> = { wallet: "Compte de jeu", battery: "Recharge batterie", invest: "Investissement" };
export function PayFlow({ mode, onClose, available, purpose = "wallet" }: { mode: "dep" | "wd"; onClose: () => void; available: number; purpose?: Purpose }) {
  const dep = mode === "dep";
  const [dur, setDur] = useState<30 | 90 | 180>(90);
  const settings = useSettings();
  const { session, profile, kyc, refresh } = useAuth();
  const { debit, credit } = useStore();
  const [step, setStep] = useState<Step>("network");
  const [net, setNet] = useState<NetworkId | null>(null);
  const [me, setMe] = useState("");
  const [book, setBook] = useState<Contact[]>([]);
  const [who, setWho] = useState<Contact | null>(null);
  const [typed, setTyped] = useState("");
  const [typedName, setTypedName] = useState("");
  const [q, setQ] = useState("");
  const [amt, setAmt] = useState(dep ? 5000 : 5000);
  const [ref, setRef] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [busy, setBusy] = useState(false);
  const waveCheckout = useServerFn(startWaveCheckout);
  // Numéros non mémorisés : on saisit le numéro à chaque opération.
  useEffect(() => { setBook([]); setMe(""); }, []);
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
  const pick = (c: Contact) => { setWho(c); setStep("amount"); };
  const submitTyped = () => {
    const p = cleanPhone(typed);
    if (p.length !== 10) { toast.error("Numéro à 10 chiffres requis"); return; }
    const c = { name: typedName.trim() || (!me || p === me ? "Moi" : "Autre numéro"), phone: p };
    if (!me) { localStorage.setItem(ME, p); setMe(p); }
    else if (p !== me && !book.some((b) => b.phone === p)) { const nb = [c, ...book].slice(0, 8); localStorage.setItem(BOOK, JSON.stringify(nb)); setBook(nb); }
    pick(c);
  };
  const remove = (p: string) => { const nb = book.filter((b) => b.phone !== p); localStorage.setItem(BOOK, JSON.stringify(nb)); setBook(nb); };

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
    setBusy(true);
    try {
      const r = await waveCheckout({ data: { amount: amt, phone: who.phone, origin: window.location.origin } });
      if (r.url) { window.location.href = r.url; return; }
      if (r.error === "not_configured") { if (acc?.number) setStep("pay"); else toast.error("Paiement Wave pas encore activé."); }
      else if (acc?.number) setStep("pay"); else toast.error("Wave est indisponible pour le moment, réessayez.");
    } catch { if (acc?.number) setStep("pay"); else toast.error("Wave est indisponible pour le moment, réessayez."); }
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
    if (upErr) { setBusy(false); toast.error("Envoi de la capture impossible.", { description: /fetch|network/i.test(upErr.message) ? "Connexion instable : vérifiez votre réseau puis réessayez." : upErr.message }); return; }
    // « purpose » et « duration_days » ne sont envoyés que pour batterie / investissement : un dépôt normal marche même avant SQL-V12.
    const extra = purpose === "wallet" ? {} : { purpose, duration_days: purpose === "invest" ? dur : 90 };
    const { error } = await db.from("deposits").insert({ user_id: session.user.id, amount: amt, method: netName, account: who.phone, recipient_number: acc?.number ?? null, proof_path: path, reference: ref.trim().slice(0, 80), status: "pending", ...extra });
    setBusy(false);
    if (error) { toast.error("Envoi impossible.", { description: error.message }); return; }
    setStep("done");
  };
  const sendWithdrawal = async () => {
    if (!session || !net || !who) return;
    setBusy(true);
    // Le montant est retiré du solde d'abord (réservé), puis la demande est enregistrée ; en cas d'échec il est rendu.
    if (!debit(amt, `Retrait ${netName}`, "withdraw")) { setBusy(false); toast.error("Solde insuffisant ou compte pas encore chargé."); return; }
    const { error } = await db.from("withdrawals").insert({ user_id: session.user.id, amount: amt, method: netName, account: who.phone, recipient_name: who.name.slice(0, 60), status: verification ? "reviewing" : "pending" });
    setBusy(false);
    if (error) { credit(amt, "Retrait annulé (remboursé)", "refund"); toast.error("Retrait impossible pour le moment.", { description: error.message }); return; }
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

  if (!mounted) return null;
  // Rendu dans <body> : sinon l'écran reste coincé sous la barre du bas et la bulle d'assistance (parent animé).
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={dep ? "Dépôt" : "Retrait"} className="fixed inset-0 z-[100] mx-auto max-w-md bg-background shadow-2xl">
    <div ref={scroller} className="flex h-full flex-col overflow-y-auto overscroll-contain">
      <div className="bg-hero relative shrink-0 px-5 pb-8 pt-5">
        <div className="flex items-center justify-between">
          {step !== "network" && step !== "done" ? <button aria-label="Retour" onClick={back} className="press flex size-11 items-center justify-center rounded-2xl border bg-card/60"><ArrowLeft className="size-5" /></button> : <span />}
          <button aria-label="Fermer" onClick={onClose} className="press flex size-11 items-center justify-center rounded-2xl border bg-card/60"><X className="size-5" /></button>
        </div>
        <div className="mt-5 flex gap-1">{Array.from({ length: total }).map((_, i) => <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors", i < stepNo ? "bg-primary" : "bg-muted")} />)}</div>
        <div className="eyebrow mt-4">{dep ? "Dépôt" : "Retrait"} · {PURPOSE_NAME[purpose]} · étape {stepNo}/{total}</div>
        <h2 className="mt-1 font-display text-[28px] font-bold leading-tight rise" key={step}>{title}</h2>
      </div>

      <div className="-mt-4 flex-1 space-y-3 px-4 pb-[max(2rem,env(safe-area-inset-bottom))]">
        {step === "network" && NETWORKS.filter((n) => settings.accounts[n.id]?.enabled !== false).map((n, i) => {
          const on = settings.accounts[n.id]?.enabled !== false;
          return (
            <button key={n.id} disabled={!on} onClick={() => { setNet(n.id); setStep("number"); }} style={{ animationDelay: `${i * 50}ms` }}
              className={cn("press rise grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-3xl border bg-card p-4 text-left shadow-card", !on && "opacity-50")}>
              <span className="overflow-hidden rounded-full"><PayLogo id={n.id} size={56} /></span>
              <span className="min-w-0"><span className="block text-base font-semibold">{n.name}</span><span className={cn("block truncate text-sm", on ? "text-muted-foreground" : "text-loss")}>{on ? (dep ? `Payer depuis ${n.name}` : `Recevoir sur ${n.name}`) : "Indisponible"}</span></span>
              <ChevronRight className="size-5 text-muted-foreground" />
            </button>
          );
        })}

        {step === "number" && <>
          {!dep && <label className="flex h-14 items-center gap-3 rounded-2xl border bg-card px-4"><Search className="size-5 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, numéro de téléphone…" className="h-full flex-1 bg-transparent text-sm outline-hidden" /></label>}
          {me && <ContactRow c={{ name: "Moi", phone: me }} me onClick={() => pick({ name: "Moi", phone: me })} />}
          {filtered.map((c) => <ContactRow key={c.phone} c={c} onClick={() => pick(c)} onRemove={() => remove(c.phone)} />)}
          <div className="space-y-2 rounded-3xl border bg-card p-4">
            <div className="flex items-center gap-2 text-sm font-medium"><Plus className="size-4" />{me ? "Utiliser un autre numéro" : "Votre numéro mobile money"}</div>
            <div className="grid grid-cols-[auto_minmax(0,1fr)] overflow-hidden rounded-xl border bg-background">
              <span className="num flex items-center border-r px-3 text-sm">+225</span>
              <input inputMode="tel" aria-label="Numéro" value={typed} onChange={(e) => setTyped(cleanPhone(e.target.value))} onKeyDown={(e) => { if (e.key === "Enter") submitTyped(); }} placeholder="07 00 00 00 00" className="num h-12 min-w-0 bg-transparent px-3 outline-hidden" />
            </div>
            {!dep && me && <input value={typedName} onChange={(e) => setTypedName(e.target.value)} placeholder="Nom du bénéficiaire" className="h-11 w-full rounded-xl border bg-background px-3 text-sm outline-hidden" />}
            <button onClick={submitTyped} className="press shine bg-grad-primary h-12 w-full rounded-xl font-bold">Suivant</button>
          </div>
        </>}

        {step === "amount" && <>
          <div className="rounded-3xl border bg-card p-4">
            <div className="eyebrow">Montant (min {fmtF(min)})</div>
            <div className="mt-1 flex items-baseline gap-2"><input inputMode="numeric" aria-label="Montant" value={amt || ""} onChange={(e) => setAmt(Number(e.target.value.replace(/\D/g, "").slice(0, 9)) || 0)} className="num w-full min-w-0 bg-transparent font-display text-4xl font-bold outline-hidden" /><span className="text-xl font-bold text-muted-foreground">F</span></div>
            <div className="mt-3 grid grid-cols-4 gap-1.5">{(dep ? [3000, 5000, 10000, 20000] : [2000, 5000, 10000, 20000]).map((v) => <button key={v} onClick={() => setAmt(v)} className={cn("press num h-9 rounded-lg border text-xs", amt === v && "border-primary bg-primary/10")}>{fmtF(v)}</button>)}</div>
            {dep && purpose === "invest" && <div className="mt-3 grid grid-cols-3 gap-1">{([30, 90, 180] as const).map((d) => <button key={d} onClick={() => setDur(d)} className={cn("press h-9 rounded-lg border text-xs", dur === d && "border-primary bg-primary/10")}>{d} jours</button>)}</div>}
            {!dep && <div className="mt-3 text-xs text-muted-foreground">Solde disponible : <span className="num font-semibold text-foreground">{fmtF(available)}</span></div>}
          </div>
          <div className="divide-y rounded-3xl border bg-card text-sm">
            <Row k="Réseau" v={<span className="flex items-center gap-2">{net && <PayLogo id={net} size={22} />}{netName}</span>} />
            <Row k={dep ? "Numéro débité" : "Numéro destinataire"} v={<span className="num">{who ? showPhone(who.phone) : ""}</span>} />
            {!dep && <Row k="Bénéficiaire" v={who?.name ?? ""} />}
            {dep && <Row k="Compte de réception" v={acc?.number ? <span className="num">{acc.name ? `${acc.name} · ` : ""}{acc.number}</span> : <span className="text-loss">Non configuré</span>} />}
            <Row k="Montant" v={<span className="num">{fmtF(amt)}</span>} />
            <Row k={dep ? `Commission${feeTag(settings.fees.deposit)}` : `Frais${amt >= settings.fees.withdraw.from ? feeTag(settings.fees.withdraw) : ""}`} v={<span className="num text-amber">− {fmtF(fee)}</span>} />
            <Row k={dep ? "Montant crédité" : "Montant net reçu"} v={<span className="num font-bold text-gain">{fmtF(nett)}</span>} />
          </div>
          <p className="px-1 text-[11px] text-muted-foreground">{dep && purpose === "battery" ? "Cette recharge sert uniquement à la batterie : jauge à 100 %, tours casino offerts et tours de roue. Elle n'ajoute pas d'argent au solde de jeu. " : dep && purpose === "invest" ? `Le montant net est placé directement en investissement (${dur} jours), séparé du solde de jeu. ` : ""}{dep ? `${depositReviewLevel(amt) === "normal" ? "Procédure normale" : "Vérification supplémentaire"}. Le crédit est appliqué une seule fois, après validation.${purpose === "wallet" && !profile?.welcome_bonus && amt >= WELCOME_MIN_DEPOSIT ? ` Bonus de bienvenue de ${fmtF(WELCOME_BONUS)} après validation.` : ""}` : `${verification ? kyc === "approved" ? "Votre identité est déjà confirmée ; cette demande suivra une vérification supplémentaire. " : "Après confirmation, vous ajouterez votre pièce d’identité pour ce retrait. " : "Aucune pièce d’identité n’est demandée pour ce montant. "}Le montant est réservé dès l'envoi et remboursé si la demande est refusée.`}</p>
          {amtErr && <p className="px-1 text-xs font-medium text-loss">{amtErr}</p>}
          <div className="sticky bottom-0 -mx-4 bg-gradient-to-t from-background via-background to-transparent px-4 pb-3 pt-4">
          <button disabled={busy || !!amtErr} onClick={() => void toRecap()} className="press shine bg-grad-primary h-14 w-full rounded-2xl text-base font-bold disabled:opacity-50">{busy ? "Envoi…" : dep ? "Continuer vers le paiement" : `Confirmer le retrait de ${fmtF(amt)}`}</button>
          </div>
        </>}

        {step === "confirm" && <div className="space-y-4 rise">
          <div className="rounded-3xl border border-amber/40 bg-amber/10 p-5">
            <div className="mb-3 flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-full bg-amber/20">
                <ShieldCheck className="size-5 text-amber" />
              </span>
              <div>
                <div className="font-semibold">Confirmation requise</div>
                <div className="text-xs text-muted-foreground">Retrait de {fmtF(amt)} ou plus</div>
              </div>
            </div>
            <div className="space-y-2 rounded-xl bg-card/60 p-4 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Montant</span><span className="num font-bold">{fmtF(amt)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Frais</span><span className="num text-muted-foreground">-{fmtF(withdrawFee(amt, settings.fees))}</span></div>
              <div className="border-t pt-2 flex justify-between"><span className="font-semibold">Vous recevrez</span><span className="num font-bold text-gain">{fmtF(withdrawNet(amt, settings.fees))}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Réseau</span><span className="font-semibold">{netName}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Bénéficiaire</span><span className="num font-semibold">{who?.phone ?? ""}</span></div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Cette opération est irréversible une fois validée. Vérifiez attentivement le numéro bénéficiaire avant de confirmer.
            </p>
          </div>
          <button disabled={busy} onClick={() => void sendWithdrawal()}
            className="press shine bg-grad-primary h-14 w-full rounded-2xl text-base font-bold disabled:opacity-50">
            {busy ? "Envoi en cours…" : `Confirmer le retrait de ${fmtF(amt)}`}
          </button>
          <button onClick={back} className="press h-11 w-full rounded-2xl border text-sm text-muted-foreground">
            Modifier
          </button>
        </div>}

        {step === "identity" && <>
          <div className="flex gap-3 rounded-2xl border bg-card p-4">
            <ShieldCheck className="size-6 shrink-0 text-primary" />
            <div><div className="text-sm font-semibold">Une vérification uniquement pour ce montant</div><p className="mt-1 text-xs text-muted-foreground">Cette tentative dépasse le plafond sans vérification. Tant que votre identité n’est pas validée, tous les autres retraits sont également bloqués, même ceux de 1 000 ou 2 000 F.</p></div>
          </div>
          <KycForm onSubmitted={sendWithdrawal} submitLabel="Envoyer la pièce et le retrait" />
          {kyc === "pending" && <button disabled={busy} onClick={() => void sendWithdrawal()} className="press shine bg-grad-primary h-14 w-full rounded-2xl text-base font-bold disabled:opacity-50">{busy ? "Envoi…" : "Envoyer le retrait pour vérification"}</button>}
        </>}

        {step === "pay" && acc && <>
          <div className="rise rounded-3xl border bg-card p-5 text-center">
            <span className="mx-auto block w-fit overflow-hidden rounded-full"><PayLogo id={net!} size={64} /></span>
            <div className="mt-3 text-sm text-muted-foreground">Envoyez exactement</div>
            <Amount value={amt} className="font-display text-4xl font-bold" />
            <div className="mt-3 text-sm text-muted-foreground">depuis votre compte {netName} au numéro</div>
            <button onClick={() => { void (navigator.clipboard?.writeText(acc.number) ?? Promise.reject()).then(() => toast.success("Numéro copié"), () => toast.error("Copie impossible : recopiez le numéro à la main")); }} className="press num mx-auto mt-1 flex items-center gap-2 rounded-xl border px-4 py-2 text-xl font-bold"><span>{acc.number}</span><Copy className="size-4" /></button>
            {acc.name && <div className="mt-1 text-sm">{acc.name}</div>}
          </div>
          <ol className="list-decimal space-y-1 rounded-3xl border bg-card p-4 pl-8 text-sm text-muted-foreground">
            <li>Ouvrez votre application {netName} et faites le transfert.</li>
            <li>Notez la référence de la transaction.</li>
            <li>Faites une capture d'écran de la confirmation.</li>
            <li>Revenez ici et envoyez-les ci-dessous.</li>
          </ol>
          <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Référence de transaction" className="num h-12 w-full rounded-2xl border bg-card px-4 text-sm outline-hidden focus:border-primary" />
          <label className={cn("press flex h-14 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed text-sm", proof && "border-gain text-gain")}>
            {proof ? <Check className="size-4" /> : <ImageUp className="size-4" />}{proof ? proof.name.slice(0, 28) : "Ajouter la capture d'écran"}
            <input type="file" accept="image/*" className="hidden" onChange={(e) => { const input = e.target; const f = input.files?.[0]; if (!f) return; void pickProof(f).finally(() => { input.value = ""; }); }} />
          </label>
          <div className="sticky bottom-0 -mx-4 bg-gradient-to-t from-background via-background to-transparent px-4 pb-3 pt-4">
            <button disabled={busy} onClick={sendDeposit} className="press shine bg-grad-primary h-14 w-full rounded-2xl text-base font-bold disabled:opacity-50">{busy ? "Envoi…" : "J'ai payé, envoyer la preuve"}</button>
          </div>
        </>}

        {step === "done" && <div className="rise space-y-5 pt-2">
          {/* Icône résultat */}
          <div className="flex flex-col items-center gap-3 pt-2">
            <div className="flex size-20 items-center justify-center rounded-full bg-gain/15 ring-4 ring-gain/20">
              <ShieldCheck className="size-10 text-gain" />
            </div>
            <div className="text-center">
              <div className="font-display text-xl font-bold">{dep ? "Demande envoyée" : "Retrait enregistré"}</div>
              <div className="mt-1 text-sm text-muted-foreground">
                {dep ? "En attente de vérification" : verification ? "Vérification d'identité en cours" : "En cours de traitement"}
              </div>
            </div>
          </div>

          {/* Récapitulatif */}
          <div className="rounded-2xl border bg-card divide-y">
            <div className="grid grid-cols-2 p-3.5">
              <span className="text-sm text-muted-foreground">Montant</span>
              <span className="num text-right font-bold">{fmtF(amt)}</span>
            </div>
            <div className="grid grid-cols-2 p-3.5">
              <span className="text-sm text-muted-foreground">Frais</span>
              <span className="num text-right text-muted-foreground">-{fmtF(fee)}</span>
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
              <span className="ml-auto rounded-full bg-amber/20 px-2.5 py-1 text-xs font-semibold text-amber">
                {dep ? "En attente" : verification ? "En vérification" : "En traitement"}
              </span>
            </div>
          </div>

          <p className="text-center text-xs text-muted-foreground">
            {dep
              ? (purpose === "battery" ? "Votre batterie sera rechargée après validation de votre paiement." : purpose === "invest" ? `${fmtF(nett)} seront placés en investissement après validation de votre paiement.` : `${fmtF(nett)} seront crédités après validation de votre paiement.`)
              : `Vous recevrez ${fmtF(nett)} sur votre ${netName} dès que le paiement est effectué.`}
          </p>
          <button onClick={onClose} className="press shine bg-grad-primary h-14 w-full rounded-2xl text-base font-bold">
            Terminé
          </button>
        </div>}
      </div>
    </div>
    </div>,
    document.body,
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-4 py-3"><span className="text-muted-foreground">{k}</span><span className="min-w-0 justify-self-end truncate text-right font-medium">{v}</span></div>;
}
function ContactRow({ c, me, onClick, onRemove }: { c: Contact; me?: boolean; onClick: () => void; onRemove?: () => void }) {
  return (
    <div className="relative">
      <button onClick={onClick} className="press grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-3xl border bg-card p-4 text-left shadow-card">
        <span className={cn("flex size-12 items-center justify-center rounded-full text-lg font-bold", me ? "bg-grad-primary" : "bg-muted text-muted-foreground")}>{c.name.slice(0, 1).toUpperCase()}</span>
        <span className="min-w-0"><span className="block truncate font-semibold">{c.name}</span><span className="num block text-sm text-muted-foreground">{showPhone(c.phone)}</span></span>
        {!onRemove && <ChevronRight className="size-5 text-muted-foreground" />}
      </button>
      {onRemove && <button aria-label={`Supprimer ${c.name}`} onClick={onRemove} className="press absolute right-3 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-muted"><X className="size-4" /></button>}
    </div>
  );
}
