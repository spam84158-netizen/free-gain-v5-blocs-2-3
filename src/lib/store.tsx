import { sfx } from "@/lib/sfx";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Selection } from "./sports";
import { db } from "./db";
import { BATTERY_DRAIN, BATTERY_RECHARGE_MIN, rechargeFreeRounds, rechargeSpins } from "./rules";

export type Bet = { id: string; type: "single" | "combi"; selections: Selection[]; stake: number; odd: number; status: "open" | "won" | "lost" | "cashout" | "refunded"; at: number; payout?: number };
export type Tx = { id: string; kind: "deposit" | "withdraw" | "bet" | "win" | "bonus" | "game"; label: string; amount: number; at: number };
export type User = { phone: string; name: string; code: string };

type State = { user: User | null; balance: number; bonus: number; battery: number; freeRounds: number; slip: Selection[]; bets: Bet[]; txs: Tx[]; theme: "dark" | "light"; hidden: boolean; gameNet: Record<string, number>; lastSpin: string; lastQuiz: string; lastQuizEarned: number; spins: number; deposited: number; wagered: number; fx: { id: number; kind: "win" | "loss"; amount: number } | null };
const initial: State = { user: null, balance: 0, bonus: 0, battery: 0, freeRounds: 0, slip: [], bets: [], txs: [], theme: "dark", hidden: false, gameNet: {}, lastSpin: "", lastQuiz: "", lastQuizEarned: 0, spins: 0, deposited: 0, wagered: 0, fx: null };
const KEY = "freegain:v1";

type Ctx = State & {
  set: (p: Partial<State>) => void;
  toggleSel: (s: Selection) => void;
  clearSlip: () => void;
  /** Debit a stake; returns false if insufficient. */
  debit: (amount: number, label: string, kind?: Tx["kind"]) => boolean;
  credit: (amount: number, label: string, kind?: Tx["kind"]) => void;
  placeBet: (stake: number, type: Bet["type"]) => Bet | null;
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
};
const C = createContext<Ctx | null>(null);
const uid = () => Math.random().toString(36).slice(2, 10).toUpperCase();

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<State>(initial);
  const loaded = useRef(false);
  const sRef = useRef(s);
  sRef.current = s;
  const currentUidRef = useRef<string | null>(null);

  useEffect(() => {
    if (!loaded.current) return;
    const uid = currentUidRef.current;
    const k = uid ? `freegain:v1:${uid}` : "freegain:v1:guest";
    try { localStorage.setItem(k, JSON.stringify(s)); } catch {}
    document.documentElement.classList.toggle("light", s.theme === "light");
  }, [s]);

  useEffect(() => {
    const ADMINS = ["mael91420@gmail.com", "spam84158@gmail.com", "yureijianyu@gmail.com"];

    const switchUser = (uid: string | null, email?: string | null) => {
      if (currentUidRef.current && loaded.current) {
        try { localStorage.setItem(`freegain:v1:${currentUidRef.current}`, JSON.stringify(sRef.current)); } catch {}
      }
      currentUidRef.current = uid;

      const k = uid ? `freegain:v1:${uid}` : "freegain:v1:guest";
      let data: State | null = null;
      try {
        const raw = localStorage.getItem(k) || (!uid ? localStorage.getItem(KEY) : null);
        if (raw) data = JSON.parse(raw);
      } catch {}

      const isAdmin = email && ADMINS.includes(email.toLowerCase());

      if (data) {
        if (isAdmin && (!data.balance || data.balance < 5_000_000)) {
          data.balance = 5_000_000;
        }
        setS({ ...initial, ...data, fx: null });
      } else {
        const base = { ...initial };
        if (isAdmin) base.balance = 5_000_000;
        setS(base);
      }
      loaded.current = true;
    };

    supabase.auth.getSession().then(({ data }) => {
      switchUser(data.session?.user.id || null, data.session?.user.email);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_, session) => {
      switchUser(session?.user.id || null, session?.user.email);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const tx = (kind: Tx["kind"], label: string, amount: number): Tx => ({ id: uid(), kind, label, amount, at: Date.now() });
  const api: Ctx = {
    ...s,
    set: (p) => setS((x) => ({ ...x, ...p })),
    toggleSel: (sel) => setS((x) => {
      const exists = x.slip.find((y) => y.id === sel.id);
      if (exists) return { ...x, slip: x.slip.filter((y) => y.id !== sel.id) };
      return { ...x, slip: [...x.slip.filter((y) => y.matchId !== sel.matchId), sel] };
    }),
    clearSlip: () => setS((x) => ({ ...x, slip: [] })),
    debit: (amount, label, kind = "game") => {
      if (amount <= 0 || amount > s.balance) return false;
      if (kind === "game" || kind === "bet") sfx("play");
      setS((x) => ({ ...x, balance: x.balance - amount, battery: kind === "game" || kind === "bet" ? Math.max(0, Math.min(100, x.battery) - BATTERY_DRAIN) : Math.min(100, x.battery), wagered: x.wagered + (kind === "game" || kind === "bet" ? amount : 0), txs: [tx(kind, label, -amount), ...x.txs].slice(0, 200) }));
      return true;
    },
    credit: (amount, label, kind = "win") => {
      if (amount <= 0) return;
      if (kind === "win") sfx("win");
      setS((x) => ({ ...x, balance: x.balance + amount, battery: kind === "deposit" && amount >= BATTERY_RECHARGE_MIN ? 100 : Math.min(100, x.battery), freeRounds: x.freeRounds + (kind === "deposit" ? rechargeFreeRounds(amount) : 0), spins: x.spins + (kind === "deposit" ? rechargeSpins(amount) : 0), deposited: x.deposited + (kind === "deposit" ? amount : 0), fx: kind === "win" ? { id: Date.now(), kind: "win", amount } : x.fx, txs: [tx(kind, label, amount), ...x.txs].slice(0, 200) }));
    },
    consumeFreeRound: (label) => {
      if (s.freeRounds <= 0 || s.battery <= 0) return false;
      sfx("play");
      setS((x) => ({ ...x, freeRounds: Math.max(0, x.freeRounds - 1), battery: Math.max(0, Math.min(100, x.battery) - BATTERY_DRAIN), txs: [tx("bonus", `${label} (tour offert)`, 0), ...x.txs].slice(0, 200) }));
      return true;
    },
    placeBet: (stake, type) => {
      if (!s.slip.length || stake < 100 || stake > s.balance) return null;
      const sels = type === "single" ? s.slip.slice(0, 1) : s.slip;
      const odd = sels.reduce((a, b) => a * b.odd, 1);
      const bet: Bet = { id: "FG" + uid(), type, selections: sels, stake, odd, status: "open", at: Date.now() };
      setS((x) => ({ ...x, balance: x.balance - stake, wagered: x.wagered + stake, slip: [], bets: [bet, ...x.bets], txs: [tx("bet", `Pari ${bet.id}`, -stake), ...x.txs] }));
      // Copie serveur du coupon : l'admin le voit et peut le payer ou rembourser la mise.
      void db.auth.getSession().then(({ data }) => {
        const u = data.session?.user.id;
        if (u) void db.from("bets").insert({ id: bet.id, user_id: u, kind: type, selections: sels, stake, odd: Math.round(odd * 100) / 100 });
      });
      return bet;
    },
    recordGame: (slug, delta) => setS((x) => ({ ...x, gameNet: { ...x.gameNet, [slug]: (x.gameNet[slug] ?? 0) + delta } })),
    claimCashback: (slug, amount, name) => setS((x) => ({ ...x, bonus: x.bonus + amount, gameNet: { ...x.gameNet, [slug]: 0 }, txs: [tx("bonus", `Cashback ${name}`, amount), ...x.txs].slice(0, 200) })),
    addBonus: (amount, label) => setS((x) => ({ ...x, bonus: x.bonus + amount, txs: [tx("bonus", label, amount), ...x.txs].slice(0, 200) })),
    lose: (amount) => { sfx("lose"); setS((x) => ({ ...x, fx: { id: Date.now(), kind: "loss", amount } })); },
    settle: (id, status, payout = 0) => setS((x) => ({
      ...x,
      bets: x.bets.map((b) => (b.id === id ? { ...b, status, payout } : b)),
      balance: x.balance + payout,
      txs: payout > 0 ? [tx("win", `Pari ${id}`, payout), ...x.txs] : x.txs,
    })),
  };
  return <C.Provider value={api}>{children}</C.Provider>;
}
export const useStore = () => { const c = useContext(C); if (!c) throw new Error("StoreProvider missing"); return c; };
