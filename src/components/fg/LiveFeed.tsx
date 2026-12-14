import { useEffect, useState } from "react";
import { SIM_POOL, simEvent, type SimEvent } from "@/lib/sim-names";
import { fmtF } from "@/lib/format";
import { cn } from "@/lib/utils";

type Ev = { id: number; who: string; text: string; tone: "gain" | "loss" | "muted"; code: string };
const GAMES = ["Free Plane", "Fox Rocket", "Mines", "Plinko", "Penalty", "Roulette", "Dice", "Free Coin", "Tower", "Hi-Lo", "Lion Jump", "Slots", "Mega Wheel"];
const r = (a: number, b: number) => Math.floor(a + Math.random() * (b - a));
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]!;

function describe(e: SimEvent, g: string): Pick<Ev, "text" | "tone"> {
  switch (e.kind) {
    case "join": return { text: "vient de rejoindre", tone: "muted" };
    case "bet": return { text: `mise ${fmtF(e.stake)} sur ${g}`, tone: "muted" };
    case "win": return { text: `gagne ${fmtF(e.payout)} (mise ${fmtF(e.stake)} · x${e.mult.toFixed(2)}) sur ${g}`, tone: "gain" };
    default: return { text: `perd ${fmtF(e.stake)} sur ${g}`, tone: "loss" };
  }
}
/** Next event: the player is never one of the most recent names shown, so names do not loop. */
function makeEvent(id: number, recent: string[]): Ev {
  const free = SIM_POOL.filter((p) => !recent.includes(p));
  const who = pick(free.length ? free : SIM_POOL);
  const e = simEvent(Math.random, who);
  return { id, who, code: e.code, ...describe(e, pick(GAMES)) };
}

/** Live activity feed. */
export function LiveFeed({ rows = 5 }: { rows?: number }) {
  const [evs, setEvs] = useState<Ev[]>([]);
  const [playing, setPlaying] = useState(false);
  useEffect(() => { setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);
  useEffect(() => {
    let n = 0;
    const seen: string[] = [];
    const next = () => { const e = makeEvent(n++, seen.slice(-25)); seen.push(e.who); return e; };
    setEvs(Array.from({ length: rows }, next));
    if (!playing) return;
    let t: ReturnType<typeof setTimeout>;
    const loop = () => { setEvs((e) => [next(), ...e].slice(0, rows)); t = setTimeout(loop, r(1800, 5200)); };
    t = setTimeout(loop, 2000);
    return () => clearTimeout(t);
  }, [rows, playing]);
  return (
    <div className="ink-card overflow-hidden text-foreground">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-edge bg-cream p-4">
        <span className="eyebrow">Activité simulée</span><button type="button" onClick={() => setPlaying((v) => !v)} className="ink-btn bg-fg-yellow px-3 text-xs text-ink">{playing ? "Mettre l’activité en pause" : "Reprendre l’activité"}</button><span className="rounded-full border-2 border-edge bg-card px-2.5 py-1 text-[10px] font-bold text-muted-foreground">Exemples fictifs</span>
      </div>
      {evs.map((e) => (
        <div key={e.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b-2 border-edge/15 px-4 py-3 text-xs last:border-0 animate-[feedin_.4s_ease-out] motion-reduce:animate-none">
          <span className="min-w-0 leading-relaxed"><span className="font-bold">{e.who}</span> <span className={cn("num", e.tone === "gain" ? "text-gain" : e.tone === "loss" ? "text-loss" : "text-muted-foreground")}>{e.text}</span></span>
          <span className="num rounded-full border border-edge/20 bg-cream px-2 py-1 text-[10px] text-muted-foreground">{e.code}</span>
        </div>
      ))}
    </div>
  );
}
