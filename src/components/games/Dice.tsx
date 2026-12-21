import { askTopUp } from "@/lib/store";
import { useTimers } from "@/lib/use-timers";
import { sfx } from "@/lib/sfx";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { StakeInput, ActionButton, History, useBet } from "./StakePanel";
import { fmtF } from "@/lib/format";
import { cn } from "@/lib/utils";

export function Dice() {
  const { take, pay } = useBet();
  const { later } = useTimers();
  const [stake, setStake] = useState(500);
  const [target, setTarget] = useState(50);
  const [roll, setRoll] = useState<number | null>(null);
  const [hist, setHist] = useState<{ v: string; win: boolean }[]>([]);
  const [autoplay, setAutoplay] = useState(false);
  const autoRef = useRef(false);
  autoRef.current = autoplay;
  const mult = Math.floor((97 / target) * 100) / 100;

  const play = () => {
    if (!take(stake, "Dice")) { askTopUp(); setAutoplay(false); autoRef.current = false; return; }
    const r = Math.floor(Math.random() * 10000) / 100;
    sfx("tick");
    setRoll(r);
    const win = r < target;
    setHist((h) => [{ v: r.toFixed(2), win }, ...h].slice(0, 15));
    if (win) { sfx("cash"); pay(Math.floor(stake * mult), "Dice"); toast.success(`${r.toFixed(2)} — Gagné ${fmtF(stake * mult)}`); }
    else { sfx("lose"); toast.error(`${r.toFixed(2)} — Perdu`); }
    if (autoRef.current) later(() => { if (autoRef.current) play(); }, 600);
  };

  const toggleAuto = () => {
    if (!autoplay) { setAutoplay(true); autoRef.current = true; play(); }
    else { setAutoplay(false); autoRef.current = false; }
  };

  return (
    <div className="space-y-3">
      <History items={hist} />
      <div className="rounded-xl border bg-card p-5">
        <div className="mb-2 flex justify-center gap-3">
          {["de1", "de2"].map((d) => <img key={`${d}${roll}`} src={`/g/${d}.webp`} alt="" className="fg-bump size-24 mix-blend-screen" />)}
        </div>
        <div className={cn(
          "num font-display text-center text-6xl font-bold transition-colors",
          roll === null ? "text-muted-foreground" : roll < target ? "text-gain" : "text-loss"
        )}>
          {roll === null ? "00.00" : roll.toFixed(2)}
        </div>

        {/* Barre de probabilité */}
        <div className="relative mt-6 h-3 overflow-hidden rounded-full"
          style={{ background: `linear-gradient(90deg, var(--color-gain) ${target}%, var(--color-loss) ${target}%)` }}>
          {roll !== null && (
            <div className="absolute -top-1 h-5 w-1.5 rounded bg-foreground transition-all duration-300"
              style={{ left: `calc(${roll}% - 3px)` }} />
          )}
        </div>

        {/* Curseur de probabilité */}
        <input
          type="range" min={2} max={95} value={target}
          onChange={(e) => setTarget(Number(e.target.value))}
          className="mt-4 w-full accent-primary cursor-pointer"
        />

        {/* Stats */}
        <div className="mt-3 grid grid-cols-3 divide-x rounded-lg border text-center text-xs">
          <div className="p-2.5"><div className="eyebrow">Sous</div><div className="num font-semibold">{target}</div></div>
          <div className="p-2.5"><div className="eyebrow">Chance</div><div className="num font-semibold">{target}%</div></div>
          <div className="p-2.5"><div className="eyebrow">Multi</div><div className="num font-semibold text-amber">x{mult}</div></div>
        </div>
      </div>

      <div className="space-y-3 rounded-lg border p-3">
        <StakeInput stake={stake} setStake={setStake} />
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <ActionButton onClick={play}>Lancer · {fmtF(stake)}</ActionButton>
          <button
            onClick={toggleAuto}
            className={cn(
              "press h-12 rounded-lg border px-4 text-xs font-semibold",
              autoplay ? "border-loss bg-loss/20 text-loss" : "border-muted-foreground text-muted-foreground"
            )}
          >{autoplay ? "Stop" : "Auto"}</button>
        </div>
      </div>
    </div>
  );
}
