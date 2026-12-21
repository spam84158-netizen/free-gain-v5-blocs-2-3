import { askTopUp } from "@/lib/store";
import { useTimers, useOnLeave } from "@/lib/use-timers";
import { useState } from "react";
import { toast } from "sonner";
import { StakeInput, ActionButton, useBet } from "./StakePanel";
import { fmtF } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ChevronUp, ChevronDown, DollarSign } from "lucide-react";

const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const SUITS: [string, string, string][] = [
  ["♠", "#1a1a2e", "dark"],
  ["♥", "#c0392b", "red"],
  ["♦", "#c0392b", "red"],
  ["♣", "#1a1a2e", "dark"],
];
const card = () => ({ r: Math.floor(Math.random() * 13), s: Math.floor(Math.random() * 4) });

type Card = { r: number; s: number };

function PlayingCard({ c, flipping = false, size = "lg" }: { c: Card; flipping?: boolean; size?: "lg" | "sm" }) {
  const [suit, color] = SUITS[c.s]!;
  const rank = RANKS[c.r]!;
  const dim = size === "lg" ? { w: 110, h: 158 } : { w: 72, h: 100 };
  return (
    <div
      className={cn(
        "relative flex flex-col rounded-xl border-2 border-border bg-background shadow-xl transition-all duration-300",
        flipping && "scale-x-0"
      )}
      style={{ width: dim.w, height: dim.h }}
    >
      {/* Motif décoratif */}
      <div
        className="absolute inset-1.5 rounded-lg opacity-10"
        style={{ background: `repeating-linear-gradient(45deg, ${color}, ${color} 1px, transparent 1px, transparent 6px)` }}
      />
      {/* Coin supérieur gauche */}
      <div className="absolute left-2 top-1.5 leading-none" style={{ color }}>
        <div className={cn("font-black", size === "lg" ? "text-xl" : "text-sm")}>{rank}</div>
        <div className={cn("text-center", size === "lg" ? "text-lg" : "text-xs")}>{suit}</div>
      </div>
      {/* Symbole central */}
      <div className="absolute inset-0 flex items-center justify-center">
        <span className={cn("font-black select-none", size === "lg" ? "text-6xl" : "text-3xl")} style={{ color }}>
          {suit}
        </span>
      </div>
      {/* Coin inférieur droit (retourné) */}
      <div className="absolute right-2 bottom-1.5 rotate-180 leading-none" style={{ color }}>
        <div className={cn("font-black", size === "lg" ? "text-xl" : "text-sm")}>{rank}</div>
        <div className={cn("text-center", size === "lg" ? "text-lg" : "text-xs")}>{suit}</div>
      </div>
    </div>
  );
}

export function HiLo() {
  const { take, pay } = useBet();
  const { snd } = useTimers();
  const [stake, setStake] = useState(500);
  const [cur, setCur] = useState<Card>(card());
  const [prev, setPrev] = useState<Card | null>(null);
  const [m, setM] = useState(1);
  const [live, setLive] = useState(false);
  const [flipping, setFlipping] = useState(false);
  const [hist, setHist] = useState<{ correct: boolean; rank: string }[]>([]);
  const [autoplay, setAutoplay] = useState(false);

  const pHi = (12 - cur.r) / 13, pLo = cur.r / 13;
  const mHi = pHi > 0 ? Math.floor((0.97 / pHi) * 100) / 100 : 0;
  const mLo = pLo > 0 ? Math.floor((0.97 / pLo) * 100) / 100 : 0;
  useOnLeave(() => { if (live) pay(Math.floor(stake * m), "Hi-Lo"); });

  const guess = (hi: boolean) => {
    if (flipping) return;
    if (!live) {
      if (!take(stake, "Hi-Lo")) { askTopUp(); setAutoplay(false); return; }
      setLive(true);
    }
    setFlipping(true);
    setTimeout(() => {
      const n = card();
      const ok = hi ? n.r > cur.r : n.r < cur.r;
      setPrev(cur);
      setCur(n);
      setFlipping(false);
      const rank = RANKS[n.r]! + SUITS[n.s]![0];
      setHist((h) => [{ correct: ok, rank }, ...h].slice(0, 8));
      if (ok) {
        snd("correct");
        setM((x) => Math.floor(x * (hi ? mHi : mLo) * 100) / 100);
        toast.success(`${rank} — Correct ! x${(m * (hi ? mHi : mLo)).toFixed(2)}`);
      } else {
        snd("lose");
        setM(1); setLive(false); setAutoplay(false);
        toast.error(`${rank} — Perdu !`);
      }
    }, 280);
  };

  const cash = () => {
    const win = Math.floor(stake * m);
    snd("cashout");
    pay(win, "Hi-Lo");
    toast.success(`Encaissé ${fmtF(win)} !`);
    setM(1); setLive(false); setAutoplay(false);
  };

  const toggleAuto = (hi: boolean) => {
    if (!autoplay) {
      setAutoplay(true);
      guess(hi);
    } else {
      setAutoplay(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Historique compact */}
      <div className="flex gap-1 overflow-x-auto no-scrollbar">
        {hist.map((h, i) => (
          <span key={i} className={cn(
            "num shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold",
            h.correct ? "border-gain/50 text-gain" : "border-loss/50 text-loss"
          )}>{h.rank}</span>
        ))}
      </div>

      {/* Zone de jeu */}
      <div className="relative flex flex-col items-center gap-3 rounded-xl border bg-card p-4 text-white !bg-[radial-gradient(circle,#14663f,#07301d)]"
        style={{ background: "radial-gradient(ellipse at 50% 0%, color-mix(in oklab, var(--color-gain) 12%, var(--color-card)), var(--color-card))" }}>

        {/* Multiplicateur */}
        <div className="flex w-full items-center justify-between">
          <span className="eyebrow">Multiplicateur</span>
          <span className={cn("num text-2xl font-black", m > 1 ? "text-amber" : "text-muted-foreground")}>
            x{m.toFixed(2)}
          </span>
        </div>

        {/* Cartes */}
        <div className="flex items-center gap-4">
          {prev && (
            <div className="opacity-50">
              <PlayingCard c={prev} size="sm" />
            </div>
          )}
          <div className={cn("transition-all duration-300", flipping ? "scale-x-0" : "scale-x-100")}>
            <PlayingCard c={cur} flipping={false} />
          </div>
        </div>

        {/* Probabilités */}
        <div className="grid w-full grid-cols-2 gap-2 text-center text-xs text-muted-foreground">
          <div>
            <div className="num font-bold text-gain">{Math.round(pHi * 100)}%</div>
            <div>chance + haut</div>
          </div>
          <div>
            <div className="num font-bold text-sky">{Math.round(pLo * 100)}%</div>
            <div>chance + bas</div>
          </div>
        </div>
      </div>

      {/* Panel de mise et boutons */}
      <div className="space-y-3 rounded-lg border p-3">
        <StakeInput stake={stake} setStake={setStake} disabled={live} />

        <div className="grid grid-cols-2 gap-2">
          <button
            disabled={!mHi || flipping}
            onClick={() => guess(true)}
            className="press flex h-14 flex-col items-center justify-center gap-0.5 rounded-lg bg-gain/20 border border-gain/40 text-gain font-semibold disabled:opacity-40"
          >
            <ChevronUp className="size-5" />
            <span className="num text-xs">Plus haut · x{mHi.toFixed(2)}</span>
          </button>
          <button
            disabled={!mLo || flipping}
            onClick={() => guess(false)}
            className="press flex h-14 flex-col items-center justify-center gap-0.5 rounded-lg bg-sky/20 border border-sky/40 text-sky font-semibold disabled:opacity-40"
          >
            <ChevronDown className="size-5" />
            <span className="num text-xs">Plus bas · x{mLo.toFixed(2)}</span>
          </button>
        </div>

        {live && m > 1 && (
          <ActionButton tone="amber" onClick={cash}>
            <span className="flex items-center gap-2 justify-center">
              <DollarSign className="size-4" />
              Encaisser {fmtF(Math.floor(stake * m))}
            </span>
          </ActionButton>
        )}

        {!live && (
          <div className="text-center text-xs text-muted-foreground">
            Choisissez Plus haut ou Plus bas pour commencer · enchaînez pour multiplier
          </div>
        )}
      </div>
    </div>
  );
}
