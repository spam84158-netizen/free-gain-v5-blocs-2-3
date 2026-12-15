import { askTopUp } from "@/lib/store";
import { useTimers } from "@/lib/use-timers";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { StakeInput, ActionButton, History, useBet } from "./StakePanel";
import { fmtF } from "@/lib/format";
import { cn } from "@/lib/utils";

/** 20 cases : 13 perdantes, gains de x1.2 à x10. Total des multiplicateurs = 19,2 sur 20 cases, soit un retour de 96 %. */
const SEG = [0, 1.5, 0, 0, 2, 0, 1.5, 0, 0, 10, 0, 1.5, 0, 0, 1.2, 0, 1.5, 0, 0, 0];
const LABELS: Record<number, string> = { 0: "PERDU", 1.2: "x1.2", 1.5: "x1.5", 2: "x2", 3: "x3", 10: "x10" };
const col = (m: number) =>
  m === 0 ? "var(--color-elevated)" :
  m === 1.2 || m === 1.5 ? "var(--color-sky)" :
  m === 2 ? "var(--color-primary)" :
  m === 3 ? "var(--color-amber)" : "var(--color-flame)";

export function Wheel() {
  const { take, settle } = useBet();
  const { later, snd } = useTimers();
  const [stake, setStake] = useState(500);
  const [rot, setRot] = useState(0);
  const [spin, setSpin] = useState(false);
  const [hist, setHist] = useState<{ v: string; win: boolean }[]>([]);
  const [autoplay, setAutoplay] = useState(false);
  const autoRef = useRef(false);
  autoRef.current = autoplay;
  const n = SEG.length, a = 360 / n;

  const go = () => {
    if (spin) return;
    if (!take(stake, "Lucky Wheel")) { askTopUp(); setAutoplay(false); autoRef.current = false; return; }
    snd("play");
    // Tics de la roue : rapides au départ, de plus en plus espacés jusqu'à l'arrêt.
    for (let k = 1; k <= 26; k++) later(() => snd("tick"), 4200 * (1 - (1 - k / 26) ** 2));
    const i = Math.floor(Math.random() * n);
    setSpin(true);
    setRot((r) => r - (r % 360) + 360 * 6 + (360 - i * a - a / 2));
    setTimeout(() => {
      setSpin(false);
      const m = SEG[i]!;
      setHist((h) => [{ v: LABELS[m] ?? `x${m}`, win: m > 0 }, ...h].slice(0, 15));
      settle(Math.floor(stake * m), "Lucky Wheel", stake);
      if (m >= 2) snd("win"); else if (m === 0) snd("lose"); else snd("cash");
      if (m >= 1) toast.success(`${LABELS[m]} — ${fmtF(stake * m)}`);
      else toast.error(m ? `Retour ${fmtF(stake * m)}` : "Perdu");
      if (autoRef.current) later(() => { if (autoRef.current) go(); }, 1500);
    }, 4200);
  };

  const toggleAuto = () => {
    if (!autoplay) { setAutoplay(true); autoRef.current = true; go(); }
    else { setAutoplay(false); autoRef.current = false; }
  };

  const arc = (i: number) => {
    const r = 48, s = ((i * a - 90) * Math.PI) / 180, e = (((i + 1) * a - 90) * Math.PI) / 180;
    return `M50 50 L ${50 + r * Math.cos(s)} ${50 + r * Math.sin(s)} A ${r} ${r} 0 0 1 ${50 + r * Math.cos(e)} ${50 + r * Math.sin(e)} Z`;
  };

  return (
    <div className="space-y-3">
      <History items={hist} />
      <div className="relative flex justify-center rounded-xl border bg-card p-4">
        <div className="absolute left-1/2 top-2 z-10 h-0 w-0 -translate-x-1/2 border-x-[10px] border-t-[18px] border-x-transparent border-t-foreground drop-shadow-lg" />
        <svg
          viewBox="0 0 100 100"
          className="w-64 drop-shadow-xl"
          style={{ transform: `rotate(${rot}deg)`, transition: spin ? "transform 4.2s cubic-bezier(.15,.85,.2,1)" : "none" }}
        >
          {/* Bordure externe */}
          <circle cx="50" cy="50" r="49.5" fill="none" stroke="var(--color-border)" strokeWidth="1" />
          {SEG.map((m, i) => <path key={i} d={arc(i)} fill={col(m)} stroke="var(--color-background)" strokeWidth="0.5" />)}
          {SEG.map((m, i) => {
            const ang = i * a + a / 2;
            return (
              <text key={"t" + i} x="50" y="10" fontSize={m === 0 ? "3.2" : "4.2"} fontWeight="800"
                textAnchor="middle" fill="var(--color-background)"
                transform={`rotate(${ang} 50 50)`} fontFamily="JetBrains Mono">
                {m ? `x${m}` : "✕"}
              </text>
            );
          })}
          {/* Centre */}
          <circle cx="50" cy="50" r="9" fill="var(--color-background)" stroke="var(--color-border)" strokeWidth="0.8" />
          <circle cx="50" cy="50" r="4" fill="var(--color-primary)" />
        </svg>

        {/* Légende multiplicateurs */}
        <div className="absolute bottom-3 right-3 space-y-0.5">
          {[{ m: 10, label: "x10" }, { m: 3, label: "x3" }, { m: 2, label: "x2" }, { m: 1.5, label: "x1.5" }].map(({ m, label }) => (
            <div key={m} className="flex items-center gap-1.5 text-[10px]">
              <span className="size-2.5 rounded-sm" style={{ background: col(m) }} />
              <span className="num text-muted-foreground">{label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3 rounded-lg border p-3">
        <StakeInput stake={stake} setStake={setStake} disabled={spin} />
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <ActionButton disabled={spin} onClick={go}>Tourner · {fmtF(stake)}</ActionButton>
          <button
            onClick={toggleAuto}
            className={cn(
              "press h-12 rounded-lg border px-4 text-xs font-semibold",
              autoplay ? "border-loss bg-loss/20 text-loss" : "border-muted-foreground text-muted-foreground"
            )}
          >
            {autoplay ? "Stop" : "Auto"}
          </button>
        </div>
      </div>
    </div>
  );
}
