import { askTopUp } from "@/lib/store";
import { useTimers } from "@/lib/use-timers";
import { useContext, useRef, useState } from "react";
import { GameSlug } from "./StakePanel";
import { themeFor } from "@/lib/game-themes";
import { toast } from "sonner";
import { StakeInput, ActionButton, History, useBet } from "./StakePanel";
import { fmtF } from "@/lib/format";
import { cn } from "@/lib/utils";

const ROWS = 10;
const MULTS = [22, 5, 2, 1.4, 0.6, 0.3, 0.6, 1.4, 2, 5, 22]; // chemin 50/50 à chaque rangée : retour de 96,4 %
type Ball = { id: number; path: number[]; step: number };

export function Plinko() {
  const { take, settle } = useBet();
  const { later, snd } = useTimers();
  const th = themeFor(useContext(GameSlug));
  const [stake, setStake] = useState(200);
  const [balls, setBalls] = useState<Ball[]>([]);
  const [hist, setHist] = useState<{ v: string; win: boolean }[]>([]);
  const [hit, setHit] = useState<number | null>(null);
  const [autoplay, setAutoplay] = useState(false);
  const autoRef = useRef(false);
  autoRef.current = autoplay;
  const dropping = useRef(false);

  const drop = () => {
    if (!take(stake, "Plinko")) { askTopUp(); setAutoplay(false); autoRef.current = false; return; }
    snd("play");
    const path = [0];
    for (let r = 0; r < ROWS; r++) path.push(path[r]! + (Math.random() < 0.5 ? 0 : 1));
    const id = Date.now() + Math.random();
    setBalls((b) => [...b, { id, path, step: 0 }]);
    dropping.current = true;
    let s = 0;
    const t = setInterval(() => {
      s++;
      snd("tick"); // la bille touche un clou
      setBalls((b) => b.map((x) => (x.id === id ? { ...x, step: s } : x)));
      if (s >= ROWS) {
        clearInterval(t);
        const slot = path[ROWS]!;
        const m = MULTS[slot]!;
        const w = Math.floor(stake * m);
        settle(w, "Plinko", stake);
        setHist((h) => [{ v: `x${m}`, win: m >= 1 }, ...h].slice(0, 12));
        setHit(slot);
        if (m >= 2) snd("win"); else if (m < 1) snd("lose"); else snd("cash");
        if (m >= 1) toast.success(`x${m} — ${fmtF(w)}`);
        else toast.error(`x${m} — Perdu`);
        setTimeout(() => {
          setBalls((b) => b.filter((x) => x.id !== id));
          setHit(null);
          dropping.current = false;
          if (autoRef.current) later(() => { if (autoRef.current) drop(); }, 400);
        }, 500);
      }
    }, 140);
  };

  const toggleAuto = () => {
    if (!autoplay) { setAutoplay(true); autoRef.current = true; drop(); }
    else { setAutoplay(false); autoRef.current = false; }
  };

  const pos = (row: number, k: number) => ({ x: 50 + (k - row / 2) * 8.4, y: 8 + row * 8.2 });

  return (
    <div className="space-y-3">
      <History items={hist} />
      <div className="relative rounded-xl border bg-card p-2">
        <svg viewBox="0 0 100 100" className="w-full">
          {/* Clous */}
          {Array.from({ length: ROWS }, (_, r) =>
            Array.from({ length: r + 2 }, (_, k) => {
              const p = pos(r + 1, k);
              return (
                <circle key={`${r}-${k}`}
                  cx={p.x - 4.2} cy={p.y} r="1"
                  fill={th?.accent ?? "var(--color-muted-foreground)"}
                  fillOpacity={0.8}
                />
              );
            })
          )}
          {/* Billes en mouvement */}
          {balls.map((b) => {
            const p = pos(b.step, b.path[b.step]!);
            return (
              <circle key={b.id}
                cx={p.x} cy={p.y - 4} r="2.2"
                fill={th?.ball ?? "var(--color-primary)"}
                className="plinko-ball"
                style={{ transition: "cx 140ms ease-in, cy 140ms ease-in" }}
              />
            );
          })}
        </svg>

        {/* Slots multiplicateurs */}
        <div className="grid gap-0.5" style={{ gridTemplateColumns: `repeat(${MULTS.length}, 1fr)` }}>
          {MULTS.map((m, i) => (
            <div key={i}
              className={cn(
                "num rounded py-1.5 text-center text-[9px] font-bold transition-all duration-200",
                hit === i ? "scale-110 shadow-lg" : "",
                m >= 5 ? "bg-loss text-white" :
                m >= 1.4 ? "bg-amber text-black" :
                m >= 1 ? "bg-primary/80 text-white" :
                "bg-muted text-muted-foreground"
              )}
            >
              {m}x
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3 rounded-lg border p-3">
        <StakeInput stake={stake} setStake={setStake} />
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <ActionButton onClick={drop}>Lâcher · {fmtF(stake)}</ActionButton>
          <button
            onClick={toggleAuto}
            className={cn(
              "press h-12 rounded-lg border px-4 text-xs font-semibold",
              autoplay ? "border-loss bg-loss/20 text-loss autoplay-badge" : "border-muted-foreground text-muted-foreground"
            )}
          >
            {autoplay ? "Stop" : "Auto"}
          </button>
        </div>
      </div>
    </div>
  );
}
