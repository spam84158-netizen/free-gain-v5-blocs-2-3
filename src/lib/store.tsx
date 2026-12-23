import { sfx } from "@/lib/sfx";
import { applyTheme, normalizeTheme, DEFAULT_THEME, THEME_KEY, type ThemeId } from "@/lib/theme";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { supabase, supabaseConfigured } from "@/lib/supabase/client";
import type { Selection } from "./sports";
import { placeBetFn, type PlaceBetResult } from "./bets.functions";
import { db } from "./db";
import { BATTERY_DRAIN, BATTERY_RECHARGE_MIN, rechargeFreeRounds, rechargeSpins } from "./rules";
import { cleanCreditLabel } from "./labels";
import { fmtF } from "./format";

export type Bet = { id: string; type: "single" | "combi"; selections: Selection[]; stake: number; odd: number; status: "open" | "won" | "lost" | "cashout" | "refunded" | "refused"; at: number; payout?: number };
export type Tx = { id: string; kind: "deposit" | "withdraw" | "bet" | "win" | "bonus" | "game" | "refund" | "battery"; label: string; amount: number; at: number };
export type User = { phone: string; name: string; code: string };
/** Crédit reçu du serveur : dépôt validé, bonus, remboursement, recharge batterie. */
export type ServerCredit = { id: string; amount: number; label: string; kind: string };

type State = { user: User | null; balance: number; bonus: number; battery: number; freeRounds: number; slip: Selection[]; bets: Bet[]; txs: Tx[]; theme: ThemeId; hidden: boolean; gameNet: Record<string, number>; lastSpin: string; lastQuiz: string; lastQuizEarned: number; spins: number; deposited: number; hasDeposit: boolean; wagered: number; fx: { id: number; kind: "win" | "loss"; amount: number } | null };
const initial: State = { user: null, balance: 0, bonus: 0, battery: 0, freeRounds: 0, slip: [], bets: [], txs: [], theme: DEFAULT_THEME, hidden: false, gameNet: {}, lastSpin: "", lastQuiz: "", lastQuizEarned: 0, spins: 0, deposited: 0, hasDeposit: false, wagered: 0, fx: null };

// Copie de secours dans le téléphone. La vérité est sur le serveur (table wallet_state).
const LEGACY_KEY = (uid: string) => `freegain:v1:${uid}`;
const CACHE_KEY = (uid: string) => `freegain:v2:${uid}`;
const PREF_KEY = "freegain:v2:prefs";
type Cache = { state: Omit<State, "fx">; version: number; dirty: boolean; applied: string[] };
const ADMINS = ["mael91420@gmail.com", "spam84158@gmail.com", "yureijianyu@gmail.com"];

type Ctx = State & {
  /** false tant que le solde du compte n'est pas chargé depuis le serveur : on n'affiche rien plutôt qu'un faux 0. */
  ready: boolean;
  set: (p: Partial<State>) => void;
  toggleSel: (s: Selection) => void;
  clearSlip: () => void;
  /** Debit a stake; returns false if insufficient. */
  debit: (amount: number, label: string, kind?: Tx["kind"], bonusOk?: boolean) => boolean;
  credit: (amount: number, label: string, kind?: Tx["kind"]) => void;
  /** Le serveur vérifie le dépôt et le solde : renvoie le coupon, ou un message d'erreur. */
  placeBet: (stake: number, type: Bet["type"]) => Promise<Bet | string>;
  /** Remplace le ticket par les sélections d'un coupon partagé. */
  loadSlip: (sels: Selection[]) => void;
  /** Consomme un tour casino offert (batterie non vide requise) : la mise n'est pas débitée. Retourne false s'il n'y en a pas. */
  consumeFreeRound: (label: string) => boolean;
  /** Track net result per casino game (negative = loss) for cashback. */
  recordGame: (slug: string, delta: number) => void;
  /** Pay cashback into bonus and reset that game's net. */
  claimCashback: (slug: string, amount: number, name: string) => void;
  addBonus: (amount: number, label: string) => void;
  settle: (id: string, status: Bet["status"], payout?: number) => void;
  /** Show the loss animation for a finished round. */
  lose: (amount: number) => void;
  /** Va chercher les crédits validés par le serveur (dépôts, remboursements…) et les ajoute au solde. */
  collect: () => Promise<void>;
  /** Action où le serveur modifie lui-même le solde (penalty) : on envoie d'abord nos changements, puis on reprend son état. */
  serverAction: <T extends ServerState>(call: () => PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>) => Promise<{ data: T; error: null } | { data: null; error: { message: string; code?: string } }>;
};
export type ServerState = { state: Record<string, unknown>; version: number };
const C = createContext<Ctx | null>(null);
/** Tant qu'aucune recharge n'est validée : aucun bonus, aucun tour gratuit, aucun pari. */
export const hasRecharged = (x: Pick<State, "hasDeposit" | "deposited">) => x.hasDeposit || x.deposited > 0;
/** Comme sur 1xBet : solde vide = on recharge avant de jouer. */
export const askTopUp = (what = "jouer") => { void import("sonner").then(({ toast }) => toast.error("Solde insuffisant", { description: `Rechargez votre compte pour ${what}.`, action: { label: "Recharger", onClick: () => { window.dispatchEvent(new CustomEvent("fg:navigate", { detail: "/wallet" })); } } })); };
const needRecharge = () => { void import("sonner").then(({ toast }) => toast.error("Rechargez d'abord", { description: "Les bonus et les jeux gratuits s'activent après votre première recharge validée." })); };
const uid8 = () => Math.random().toString(36).slice(2, 10).toUpperCase();
const mkTx = (kind: Tx["kind"], label: string, amount: number): Tx => ({ id: uid8(), kind, label, amount, at: Date.now() });
const persistable = (x: State) => { const { fx: _fx, ...rest } = x; return rest; };

/** Applique un crédit reçu du serveur. Fonction pure : sert au chargement et à la collecte régulière. */
function applyServerCredit(x: State, c: ServerCredit): State {
  if (!(c.amount > 0)) return x;
  const label = cleanCreditLabel(c.label, c.kind);
  const txs = (t: Tx) => [t, ...x.txs].slice(0, 200);
  if (c.kind === "battery") {
    const on = c.amount >= BATTERY_RECHARGE_MIN;
    return { ...x, hasDeposit: true, battery: on ? 100 : x.battery, freeRounds: x.freeRounds + rechargeFreeRounds(c.amount), spins: x.spins + rechargeSpins(c.amount), txs: txs(mkTx("battery", `${label} (${fmtF(c.amount)})`, 0)) };
  }
  if (c.kind === "welcome") return { ...x, hasDeposit: true, bonus: x.bonus + c.amount, txs: txs(mkTx("bonus", label, c.amount)) };
  if (c.kind === "refund") return { ...x, balance: x.balance + c.amount, txs: txs(mkTx("refund", label, c.amount)) };
  // dépôt (y compris crédit manuel présenté comme un dépôt)
  return { ...x, hasDeposit: true, balance: x.balance + c.amount, deposited: x.deposited + c.amount, txs: txs(mkTx("deposit", label, c.amount)) };
}

// Coupons : l'envoi au serveur est gardé en file dans le téléphone et réessayé tant qu'il n'a pas réussi (l'admin les voit alors).
const BETQ = "fg-pending-bets";
type BetRowOut = { id: string; user_id: string; kind: string; selections: Selection[]; stake: number; odd: number };
const readQ = (): BetRowOut[] => { try { return JSON.parse(localStorage.getItem(BETQ) ?? "[]") as BetRowOut[]; } catch { return []; } };
const writeQ = (q: BetRowOut[]) => { try { localStorage.setItem(BETQ, JSON.stringify(q.slice(-60))); } catch { /* ignore */ } };
// Ancienne file d'envoi direct des coupons : les coupons passent maintenant par place_bet (vérification serveur).
async function sendPendingBets(uid: string | null) {
  if (!uid) return;
  writeQ(readQ().filter((r) => r.user_id !== uid));
}

const readPrefs = (): Partial<State> => { try { const p = JSON.parse(localStorage.getItem(PREF_KEY) ?? "{}") as Partial<State>; return { theme: normalizeTheme(localStorage.getItem(THEME_KEY)), hidden: !!p.hidden }; } catch { return {}; } };
const readCache = (uid: string): Cache | null => { try { const raw = localStorage.getItem(CACHE_KEY(uid)); return raw ? (JSON.parse(raw) as Cache) : null; } catch { return null; } };
const readLegacy = (uid: string): State | null => { try { const raw = localStorage.getItem(LEGACY_KEY(uid)); return raw ? ({ ...initial, ...JSON.parse(raw), fx: null } as State) : null; } catch { return null; } };

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<State>(initial);
  const [ready, setReady] = useState(false);
  const sRef = useRef(s);
  sRef.current = s;
  const readyRef = useRef(false);
  const uidRef = useRef<string | null>(null);
  const verRef = useRef(0);
  const genRef = useRef(0);
  const dirtyRef = useRef(false);
  const savingRef = useRef(false);
  const againRef = useRef(false);
  const appliedRef = useRef<Set<string>>(new Set());
  const seenRef = useRef<Set<string>>(new Set());
  const lastJsonRef = useRef("");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Vrai pendant qu'une action serveur modifie le solde : ni sauvegarde ni collecte en même temps. */
  const serverRef = useRef(false);
  /** Changements faits par l'application pendant ce temps-là : rejoués par-dessus l'état du serveur. */
  const replayRef = useRef<((x: State) => State)[]>([]);

  /** Change l'état tout de suite (ref) et dans React : deux appels de suite voient le bon solde. */
  const update = (fn: (x: State) => State) => { if (serverRef.current) replayRef.current.push(fn); const next = fn(sRef.current); sRef.current = next; setS(next); };

  const writeCache = () => {
    const uid = uidRef.current;
    if (!uid) return;
    try { localStorage.setItem(CACHE_KEY(uid), JSON.stringify({ state: persistable(sRef.current), version: verRef.current, dirty: dirtyRef.current, applied: [...appliedRef.current] } satisfies Cache)); } catch { /* quota */ }
  };

  const adopt = (base: State, version: number, dirty: boolean) => {
    verRef.current = version;
    dirtyRef.current = dirty;
    lastJsonRef.current = JSON.stringify(persistable(base));
    readyRef.current = true;
    sRef.current = base;
    setS(base);
    setReady(true);
    writeCache();
  };

  /** Le serveur gagne : on reprend exactement ce qu'il contient (cas rare de deux appareils en même temps). */
  const resync = async () => {
    const uid = uidRef.current;
    if (!uid) return;
    const { data, error } = await db.rpc("wallet_load");
    if (error || !data || uid !== uidRef.current) { scheduleRetry(); return; }
    const server = (data.state ?? {}) as Partial<State>;
    const credits = ((data.credits ?? []) as ServerCredit[]).filter((c) => !seenRef.current.has(c.id));
    let base: State = { ...initial, ...server, fx: null };
    for (const c of credits) { seenRef.current.add(c.id); appliedRef.current.add(c.id); base = applyServerCredit(base, c); }
    adopt(base, Number(data.version ?? 0), credits.length > 0);
    if (credits.length) { window.dispatchEvent(new CustomEvent("fg:credits", { detail: credits })); void flush(); }
  };

  const scheduleRetry = () => {
    if (retryRef.current) clearTimeout(retryRef.current);
    retryRef.current = setTimeout(() => void flush(), 8000);
  };

  /** Enregistre l'état sur le serveur (une seule sauvegarde à la fois, avec contrôle de version). */
  const flush = async () => {
    const uid = uidRef.current;
    if (!uid || !readyRef.current) return;
    if (savingRef.current) { againRef.current = true; return; }
    savingRef.current = true;
    try {
      do {
        againRef.current = false;
        const snap = persistable(sRef.current);
        const json = JSON.stringify(snap);
        const ids = [...appliedRef.current];
        const { data, error } = await db.rpc("wallet_commit", { _state: snap, _expected: verRef.current, _applied: ids });
        if (uid !== uidRef.current) return;
        if (error) {
          // « unexplained balance » : le serveur refuse un solde que rien ne justifie, on reprend le sien.
          if (/conflict|unexplained balance/i.test(error.message)) { savingRef.current = false; await resync(); return; }
          scheduleRetry();
          return;
        }
        verRef.current = Number(data);
        ids.forEach((i) => appliedRef.current.delete(i));
        dirtyRef.current = JSON.stringify(persistable(sRef.current)) !== json || appliedRef.current.size > 0;
        writeCache();
      } while (againRef.current);
    } finally { savingRef.current = false; }
  };

  const scheduleSave = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => void flush(), 500);
  };

  /** Ouvre le compte d'un joueur : charge le serveur, applique les crédits en attente, puis sauvegarde si besoin. */
  const bootstrap = async (uid: string | null, email?: string | null) => {
    const gen = ++genRef.current;
    if (timerRef.current) clearTimeout(timerRef.current);
    if (retryRef.current) clearTimeout(retryRef.current);
    if (uidRef.current) writeCache(); // ce qui n'est pas encore envoyé reste dans le téléphone
    uidRef.current = uid;
    readyRef.current = false;
    setReady(false);
    verRef.current = 0; dirtyRef.current = false; savingRef.current = false; againRef.current = false;
    appliedRef.current = new Set(); seenRef.current = new Set();
    if (!uid) {
      const guest = { ...initial, ...readPrefs() } as State;
      lastJsonRef.current = JSON.stringify(persistable(guest));
      readyRef.current = true; sRef.current = guest; setS(guest); setReady(true);
      return;
    }
    const load = async (attempt: number): Promise<void> => {
      const { data, error } = await db.rpc("wallet_load");
      if (gen !== genRef.current) return;
      const local = readCache(uid);
      if (error || !data) {
        // Pas de réseau : on ouvre la copie du téléphone si elle existe, sinon on réessaie (jamais de faux solde à 0).
        if (local) {
          local.applied.forEach((i) => { appliedRef.current.add(i); seenRef.current.add(i); });
          adopt({ ...initial, ...local.state, ...readPrefs(), fx: null }, local.version, true);
          scheduleRetry();
        } else if (attempt < 3) setTimeout(() => void load(attempt + 1), 1200 * (attempt + 1));
        else {
          // Serveur injoignable (ou SQL-V12 pas encore exécuté) : on ouvre avec l'ancien solde du téléphone, la synchronisation reprendra seule.
          adopt({ ...(readLegacy(uid) ?? initial), ...readPrefs(), fx: null }, 0, false);
          scheduleRetry();
        }
        return;
      }
      const server = (data.state ?? {}) as Partial<State>;
      const sv = Number(data.version ?? 0);
      const credits = (data.credits ?? []) as ServerCredit[];
      let base: State; let dirty = false;
      if (local && local.dirty && local.version === sv) {
        // des changements du téléphone n'avaient pas encore été envoyés : on les garde
        base = { ...initial, ...local.state, fx: null }; dirty = true;
        local.applied.forEach((i) => { appliedRef.current.add(i); seenRef.current.add(i); });
      } else if (sv === 0 && Object.keys(server).length === 0) {
        // première ouverture avec le solde serveur : on reprend une seule fois l'ancien solde stocké dans ce téléphone
        base = readLegacy(uid) ?? { ...initial }; dirty = true;
      } else base = { ...initial, ...server, fx: null };
      base = { ...base, ...readPrefs() };
      const fresh = credits.filter((c) => !appliedRef.current.has(c.id));
      for (const c of fresh) { appliedRef.current.add(c.id); seenRef.current.add(c.id); base = applyServerCredit(base, c); }
      // (plus de remise automatique à 5 000 000 F pour les admins : la mise d'un coupon doit rester débitée)
      adopt(base, sv, dirty || appliedRef.current.size > 0);
      if (dirtyRef.current) void flush();
      void sendPendingBets(uid);
      if (fresh.length) window.dispatchEvent(new CustomEvent("fg:credits", { detail: fresh }));
    };
    await load(0);
  };

  const collect = async () => {
    const uid = uidRef.current;
    if (!uid || !readyRef.current || serverRef.current) return;
    const { data, error } = await db.rpc("wallet_pending_credits");
    if (error || !data || uid !== uidRef.current || serverRef.current) return;
    const fresh = (data as ServerCredit[]).filter((c) => !seenRef.current.has(c.id));
    if (!fresh.length) return;
    fresh.forEach((c) => { seenRef.current.add(c.id); appliedRef.current.add(c.id); });
    dirtyRef.current = true;
    update((x) => fresh.reduce((st, c) => applyServerCredit(st, c), x));
    window.dispatchEvent(new CustomEvent("fg:credits", { detail: fresh }));
  };

  // Identité : une seule ouverture par compte (pas de double chargement qui écrase le solde).
  useEffect(() => {
    let booted = false;
    const open = (session: { user: { id: string; email?: string | null } } | null) => {
      const id = session?.user.id ?? null;
      if (booted && id === uidRef.current) return;
      booted = true;
      void bootstrap(id, session?.user.email);
    };
    if (!supabaseConfigured) { open(null); return; }
    void supabase.auth.getSession().then(({ data }) => open(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => { setTimeout(() => open(session), 0); });
    return () => sub.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sauvegarde dès que le solde ou l'historique change.
  useEffect(() => {
    // Avant le chargement des préférences, on ne touche pas à la couleur choisie.
    if (readyRef.current || s.theme !== DEFAULT_THEME) applyTheme(s.theme);
    try { localStorage.setItem(PREF_KEY, JSON.stringify({ theme: s.theme, hidden: s.hidden })); } catch { /* ignore */ }
    if (!uidRef.current || !readyRef.current) return;
    const json = JSON.stringify(persistable(s));
    if (json === lastJsonRef.current) return;
    lastJsonRef.current = json;
    dirtyRef.current = true;
    writeCache();
    scheduleSave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s]);

  // Envoi immédiat quand on quitte l'écran, collecte des dépôts validés, sécurité toutes les 20 s.
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") { writeCache(); void flush(); } else void collect(); };
    const onPageHide = () => { writeCache(); void flush(); };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    const t = setInterval(() => { if (document.visibilityState === "visible") { void collect(); void sendPendingBets(uidRef.current); if (dirtyRef.current) void flush(); } }, 20_000);
    return () => { document.removeEventListener("visibilitychange", onHide); window.removeEventListener("pagehide", onPageHide); clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const serverAction: Ctx["serverAction"] = async <T extends ServerState>(call: () => PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>) => {
    const uid = uidRef.current;
    const fail = (message: string) => ({ data: null, error: { message } });
    if (!uid || !readyRef.current) return fail("not signed in");
    if (serverRef.current) return fail("busy");
    if (timerRef.current) clearTimeout(timerRef.current);
    // Un changement fait à l'instant n'est peut-être pas encore noté « à envoyer » : on le note ici.
    const local = JSON.stringify(persistable(sRef.current));
    if (local !== lastJsonRef.current) { lastJsonRef.current = local; dirtyRef.current = true; }
    // Tout ce qui attend (dont un crédit administrateur) doit être enregistré avant.
    for (let i = 0, tries = 0; i < 80 && tries < 3 && (savingRef.current || dirtyRef.current); i++) {
      if (savingRef.current) await new Promise((r) => setTimeout(r, 100)); else { tries++; await flush(); }
    }
    if (savingRef.current || dirtyRef.current) return fail("network");
    serverRef.current = true; savingRef.current = true; replayRef.current = [];
    try {
      const { data, error } = await call();
      if (uid !== uidRef.current) return fail("not signed in");
      if (error || !data) {
        // Réponse perdue en route : le serveur a peut-être déjà joué, on relit son solde.
        if (!error?.code) void resync();
        return { data: null, error: error ?? { message: "network" } };
      }
      const res = data as T;
      adopt({ ...initial, ...(res.state as Partial<State>), ...readPrefs(), fx: sRef.current.fx }, Number(res.version), false);
      const missed = replayRef.current;
      serverRef.current = false; replayRef.current = [];
      missed.forEach(update);
      return { data: res, error: null };
    } catch { void resync(); return fail("network"); }
    finally { serverRef.current = false; savingRef.current = false; replayRef.current = []; }
  };

  const api: Ctx = {
    ...s,
    ready,
    collect,
    serverAction,
    set: (p) => update((x) => ({ ...x, ...p })),
    toggleSel: (sel) => update((x) => {
      const exists = x.slip.find((y) => y.id === sel.id);
      if (exists) return { ...x, slip: x.slip.filter((y) => y.id !== sel.id) };
      return { ...x, slip: [...x.slip.filter((y) => y.matchId !== sel.matchId), sel] };
    }),
    clearSlip: () => update((x) => ({ ...x, slip: [] })),
    debit: (amount, label, kind = "game", bonusOk = false) => {
      const cur = sRef.current;
      if (!readyRef.current || !uidRef.current || amount <= 0) return false;
      // Casino : le solde bonus d'abord, puis l'argent réel, seulement sur les jeux qui acceptent le bonus (bonusOk).
      // Retrait et paris : argent réel uniquement (le bonus ne se retire pas, il se joue au casino).
      const bonusUsable = kind === "game" && bonusOk;
      const pool = cur.balance + (bonusUsable ? cur.bonus : 0);
      if (amount > pool) return false;
      const fromBonus = bonusUsable ? Math.min(cur.bonus, amount) : 0;
      const fromBal = amount - fromBonus;
      if (kind === "game" || kind === "bet") sfx("play");
      update((x) => ({ ...x, balance: x.balance - fromBal, bonus: x.bonus - fromBonus, battery: kind === "game" || kind === "bet" ? Math.max(0, Math.min(100, x.battery) - BATTERY_DRAIN) : Math.min(100, x.battery), wagered: x.wagered + (kind === "game" || kind === "bet" ? amount : 0), txs: [mkTx(kind, label, -amount), ...x.txs].slice(0, 200) }));
      return true;
    },
    credit: (amount, label, kind = "win") => {
      if (amount <= 0 || !readyRef.current || !uidRef.current) return;
      // Bonus (quotidien, missions…) : seulement après une recharge, et sur le solde bonus.
      if (kind === "bonus") {
        if (!hasRecharged(sRef.current)) { needRecharge(); return; }
        sfx("bonus");
        update((x) => ({ ...x, bonus: x.bonus + amount, txs: [mkTx("bonus", label, amount), ...x.txs].slice(0, 200) }));
        return;
      }
      if (kind === "win") sfx("win");
      const clean = /admin/i.test(label) ? "Dépôt" : label;
      update((x) => ({ ...x, balance: x.balance + amount, deposited: x.deposited + (kind === "deposit" ? amount : 0), fx: kind === "win" ? { id: Date.now(), kind: "win", amount } : x.fx, txs: [mkTx(kind, clean, amount), ...x.txs].slice(0, 200) }));
    },
    consumeFreeRound: (label) => {
      const cur = sRef.current;
      if (!readyRef.current || cur.freeRounds <= 0 || cur.battery <= 0 || !hasRecharged(cur)) return false;
      sfx("play");
      update((x) => ({ ...x, freeRounds: Math.max(0, x.freeRounds - 1), battery: Math.max(0, Math.min(100, x.battery) - BATTERY_DRAIN), txs: [mkTx("bonus", `${label} (tour offert)`, 0), ...x.txs].slice(0, 200) }));
      return true;
    },
    placeBet: async (stakeIn, type) => {
      const stake = Math.floor(stakeIn);
      const cur = sRef.current;
      if (!readyRef.current || !uidRef.current || !cur.slip.length) return "Connectez-vous pour parier.";
      if (stake < 100) return "Mise minimale 100 F.";
      if (stake > cur.balance) return "Solde réel insuffisant : les paris se jouent avec l'argent déposé, pas avec le bonus.";
      const sels = type === "single" ? cur.slip.slice(0, 1) : cur.slip;
      const odd = sels.reduce((a, b) => a * b.odd, 1);
      const bet: Bet = { id: "FG" + uid8(), type, selections: sels, stake, odd, status: "open", at: Date.now() };
      // Le serveur doit avoir le solde à jour avant de vérifier.
      if (timerRef.current) clearTimeout(timerRef.current);
      await flush();
      // Le serveur recalcule chaque cote avant d'enregistrer le coupon (générateur Free Gain).
      let res: PlaceBetResult;
      try { res = await placeBetFn({ data: { id: bet.id, kind: type, stake, selections: sels } }); }
      catch (e) { return /unauthorized/i.test(String(e)) ? "Session expirée : reconnectez-vous puis réessayez." : "Pari non enregistré : vérifiez votre connexion puis réessayez."; }
      if (!res.ok && res.code === "changed") {
        const ups = res.updates;
        const closed = ups.filter((u) => u.odd === null).map((u) => u.id);
        update((x) => ({ ...x, slip: x.slip.filter((y) => !closed.includes(y.id)).map((y) => { const u = ups.find((z) => z.id === y.id); return u && u.odd !== null ? { ...y, odd: u.odd } : y; }) }));
        return closed.length ? "Une sélection n'est plus disponible : elle a été retirée du coupon. Vérifiez puis validez de nouveau." : "Les cotes ont changé : le coupon a été mis à jour. Vérifiez puis validez de nouveau.";
      }
      if (!res.ok && res.code === "unavailable") return res.message;
      if (!res.ok) {
        const error = { message: res.message };
        if (/no deposit/i.test(error.message)) return "Faites d'abord un dépôt pour pouvoir parier.";
        if (/insufficient/i.test(error.message)) return "Solde insuffisant : faites d'abord un dépôt.";
        if (/conflict/i.test(error.message)) { await resync(); return "Votre compte vient d'être mis à jour : réessayez le pari."; }
        if (/not signed in|forbidden/i.test(error.message)) return "Session expirée : reconnectez-vous puis réessayez.";
        if (/bad odd/i.test(error.message)) return "Une cote a changé ou n'est plus valable. Videz le ticket puis réessayez.";
        if (/min stake/i.test(error.message)) return "Mise minimale 100 F.";
        if (/bad coupon/i.test(error.message)) return "Coupon vide ou invalide : choisissez au moins une sélection.";
        return `Pari refusé : ${error.message}`;
      }
      const data = res.version;
      bet.selections = res.selections; bet.odd = res.selections.reduce((a, b) => a * b.odd, 1);
      // Le serveur a déjà débité la mise : on aligne le téléphone sur la même version.
      verRef.current = Number(data);
      update((x) => ({ ...x, balance: x.balance - stake, wagered: x.wagered + stake, bets: [bet, ...x.bets], txs: [mkTx("bet", `Pari ${bet.id}`, -stake), ...x.txs] }));
      return bet;
    },
    loadSlip: (sels) => update((x) => ({ ...x, slip: sels })),
    recordGame: (slug, delta) => update((x) => ({ ...x, gameNet: { ...x.gameNet, [slug]: (x.gameNet[slug] ?? 0) + delta } })),
    claimCashback: (slug, amount, name) => !hasRecharged(sRef.current) ? needRecharge() : update((x) => ({ ...x, bonus: x.bonus + amount, gameNet: { ...x.gameNet, [slug]: 0 }, txs: [mkTx("bonus", `Cashback ${name}`, amount), ...x.txs].slice(0, 200) })),
    addBonus: (amount, label) => !hasRecharged(sRef.current) ? needRecharge() : update((x) => ({ ...x, bonus: x.bonus + amount, txs: [mkTx("bonus", label, amount), ...x.txs].slice(0, 200) })),
    lose: (amount) => { sfx("lose"); update((x) => ({ ...x, fx: { id: Date.now(), kind: "loss", amount } })); },
    settle: (id, status, payout = 0) => update((x) => ({
      ...x,
      bets: x.bets.map((b) => (b.id === id ? { ...b, status, payout } : b)),
      balance: x.balance + payout,
      txs: payout > 0 ? [mkTx("win", `Pari ${id}`, payout), ...x.txs] : x.txs,
    })),
  };
  return <C.Provider value={api}>{children}</C.Provider>;
}
export const useStore = () => { const c = useContext(C); if (!c) throw new Error("StoreProvider missing"); return c; };
