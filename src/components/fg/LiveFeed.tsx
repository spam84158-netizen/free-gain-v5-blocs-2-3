import { useEffect, useState } from "react";
import { SIM_POOL, simEvent, type SimEvent } from "@/lib/sim-names";
import { fmtF } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SHOW_SIMULATED } from "@/lib/flags";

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
/** Next fictitious event: the player is never one of the most recent names shown, so names do not loop. */
function makeEvent(id: number, recent: string[]): Ev {
  const free = SIM_POOL.filter((p) => !recent.includes(p));
  const who = pick(free.length ? free : SIM_POOL);
  const e = simEvent(Math.random, who);
  return { id, who, code: e.code, ...describe(e, pick(GAMES)) };
}

/** Activity of fictitious players, labelled as such. Never shown as real payments. */
export function LiveFeed({ rows = 5 }: { rows?: number }) {
  const [evs, setEvs] = useState<Ev[]>([]);
  useEffect(() => {
    if (!SHOW_SIMULATED) return;
    let n = 0;
    const seen: string[] = [];
    const next = () => { const e = makeEvent(n++, seen.slice(-25)); seen.push(e.who); return e; };
    setEvs(Array.from({ length: rows }, next));
    let t: ReturnType<typeof setTimeout>;
    const loop = () => { setEvs((e) => [next(), ...e].slice(0, rows)); t = setTimeout(loop, r(1800, 5200)); };
    t = setTimeout(loop, 2000);
    return () => clearTimeout(t);
  }, [rows]);
  if (!SHOW_SIMULATED) return null;
  return (
    <div className="rounded-xl border bg-card">
      <div className="flex items-center justify-between border-b px-3 py-2">
        <span className="eyebrow">Activité en direct</span>
        <span className="rounded-full bg-gain/15 px-2 py-0.5 text-[10px] font-semibold text-gain">En direct</span>
      </div>
      {evs.map((e) => (
        <div key={e.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 border-b px-3 py-1.5 text-xs last:border-0 animate-[feedin_.4s_ease-out]">
          <span className="truncate"><span className="font-medium">{e.who}</span> <span className={cn(e.tone === "gain" ? "text-gain" : e.tone === "loss" ? "text-loss" : "text-muted-foreground")}>{e.text}</span></span>
          <span className="num text-[10px] text-muted-foreground">{e.code}</span>
        </div>
      ))}
    </div>
  );
}
