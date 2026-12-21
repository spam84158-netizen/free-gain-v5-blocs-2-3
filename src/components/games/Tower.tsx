import towerImg from "@/assets/games/tower.webp";
import { askTopUp } from "@/lib/store";
import { useOnLeave } from "@/lib/use-timers";
import { sfx } from "@/lib/sfx";
import { useState } from "react";
import { toast } from "sonner";
import { Skull, Gem } from "lucide-react";
import { StakeInput, ActionButton, useBet } from "./StakePanel";
import { fmtF } from "@/lib/format";
import { cn } from "@/lib/utils";

const FLOORS = 8;
/** 1 piège sur 3 portes par étage : 2 chances sur 3 de passer. Multiplicateur = 0,96 / (2/3)^étage, soit un retour de 96 % à chaque étage. */
const mult = (f: number) => (f === 0 ? 1 : Math.floor(0.96 * Math.pow(1.5, f) * 100) / 100);
export function Tower() {
  const { take, pay } = useBet();
  const [stake, setStake] = useState(500);
  const [traps, setTraps] = useState<number[] | null>(null);
  const [floor, setFloor] = useState(0);
  const [picks, setPicks] = useState<number[]>([]);
  const [dead, setDead] = useState(false);
  const playing = !!traps && !dead && floor < FLOORS;
  useOnLeave(() => { if (playing) pay(Math.floor(stake * mult(floor)), "Fox Tower"); });
  const start = () => { if (!take(stake, "Fox Tower")) { askTopUp(); return; } setTraps(Array.from({ length: FLOORS }, () => Math.floor(Math.random() * 3))); sfx("play"); setFloor(0); setPicks([]); setDead(false); };
  const pick = (f: number, d: number) => {
    if (!playing || f !== floor) return;
    setPicks([...picks, d]);
    if (traps![f] === d) { setDead(true); sfx("lose"); toast.error("Piège !"); return; }
    setFloor(f + 1); sfx("correct");
    if (f + 1 === FLOORS) { pay(Math.floor(stake * mult(FLOORS)), "Fox Tower"); sfx("win"); toast.success("Sommet atteint !"); }
  };
  const cash = () => { const w = Math.floor(stake * mult(floor)); pay(w, "Fox Tower"); setDead(true); sfx("cashout"); toast.success(`Gain ${fmtF(w)}`); };
  return (
    <div className="space-y-3">
      <div className="space-y-1 rounded-lg border p-2 text-white" style={{ background: `linear-gradient(#0a0f2acc,#0a0f2acc), url(${towerImg}) center/cover` }}>
        {Array.from({ length: FLOORS }, (_, i) => FLOORS - 1 - i).map((f) => (
          <div key={f} className={cn("grid grid-cols-[3.5rem_1fr_1fr_1fr] items-center gap-1", f === floor && playing && "rounded-md ring-1 ring-primary")}>
            <span className="num text-center text-[11px] text-muted-foreground">x{mult(f + 1)}</span>
            {[0, 1, 2].map((d) => {
              const chosen = picks[f] === d; const show = (dead || floor > f) && traps;
              const trap = traps?.[f] === d;
              return (
                <button key={d} onClick={() => pick(f, d)} className={cn("press flex h-9 items-center justify-center rounded-t-full border border-[#e8b23a] bg-gradient-to-b from-[#8a5a14] to-[#3a2408]",
                  show && trap && "border-loss/50 bg-loss/15", chosen && !trap && "border-gain/50 bg-gain/15", f !== floor && "opacity-70")}>
                  {show && trap ? <Skull className="size-4 text-loss" /> : chosen ? <img src="/g/fox.webp" alt="Renard" className="h-8" /> : null}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="space-y-3 rounded-lg border p-3"><StakeInput stake={stake} setStake={setStake} disabled={playing} />
        {playing ? <ActionButton tone="amber" disabled={!floor} onClick={cash}>Encaisser {fmtF(stake * mult(floor))}</ActionButton> : <ActionButton onClick={start}>Grimper · {fmtF(stake)}</ActionButton>}</div>
    </div>
  );
}
