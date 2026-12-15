import { askTopUp } from "@/lib/store";
import { useTimers, useOnLeave } from "@/lib/use-timers";
import { useContext, useRef, useState } from "react";
import { GameSlug } from "./StakePanel";
import { themeFor } from "@/lib/game-themes";
import { toast } from "sonner";
import { StakeInput, ActionButton, History, useBet } from "./StakePanel";
import { fmtF } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PENALTY_RTP, PENALTY_SAVE, grossWin } from "@/lib/rules";
import { useSettings } from "@/lib/settings";
import { useStore } from "@/lib/store";
import { recordRound, type RoundEvent } from "@/lib/rounds";

// Goal zones (percent of the goal box). Keeper stands at the centre line.
const ZONES = [{ x: 14, y: 24 }, { x: 50, y: 20 }, { x: 86, y: 24 }, { x: 16, y: 74 }, { x: 50, y: 72 }, { x: 84, y: 74 }];
type ShotType = "place" | "power" | "lob";
/** Save and miss probability per shot type, relative to the difficulty's base save chance. */
const SHOTS: Record<ShotType, { label: string; save: (p: number) => number; miss: number; ms: number }> = {
  place: { label: "Placé", save: (p) => p, miss: 0, ms: 650 },
  power: { label: "Puissant", save: (p) => p * 0.8, miss: 0.08, ms: 380 },
  lob: { label: "Piqué", save: (p) => p * 0.6, miss: 0.18, ms: 900 },
};
/** Multiplier per goal for a shot type, keeping the announced RTP. */
export const shotMult = (type: ShotType, base: number) => { const s = SHOTS[type]; return Math.floor((PENALTY_RTP / (1 - s.save(base) - s.miss)) * 100) / 100; };

type Shot = { aim: number; type: ShotType; outcome: "goal" | "save" | "miss"; dive: number };
export function Penalty() {
  const { take, pay } = useBet();
  const { snd } = useTimers();
  const [shirt, gk] = themeFor(useContext(GameSlug))?.kit ?? ["#f77f00", "#f5d000"];
  const { lose } = useStore();
  const { games } = useSettings();
  const base = PENALTY_SAVE[games["penalty"]?.difficulty ?? "normal"];
  const [stake, setStake] = useState(500);
  const [mult, setMult] = useState(1);
  const [goals, setGoals] = useState(0);
  const [type, setType] = useState<ShotType>("place");
  const [shot, setShot] = useState<Shot | null>(null);
  const [busy, setBusy] = useState(false);
  const [hist, setHist] = useState<{ v: string; win: boolean }[]>([]);
  const start = useRef(0);
  const events = useRef<RoundEvent[]>([]);
  useOnLeave(() => { if (goals > 0) pay(grossWin(stake, mult), "Penalty Shoot"); });

  const shoot = (aim: number) => {
    if (busy) return;
    if (goals === 0) {
      if (!take(stake, "Penalty Shoot")) { askTopUp(); return; }
      start.current = Date.now(); events.current = [];
    }
    const s = SHOTS[type];
    const r = Math.random();
    const outcome: Shot["outcome"] = r < s.miss ? "miss" : r < s.miss + s.save(base) ? "save" : "goal";
    // A save means the keeper read the shot: he dives to the aimed zone. Otherwise he dives elsewhere.
    const others = ZONES.map((_, i) => i).filter((i) => i !== aim);
    const dive = outcome === "save" ? aim : others[Math.floor(Math.random() * others.length)]!;
    snd("play");
    setBusy(true); setShot({ aim, type, outcome, dive });
    events.current.push({ t: Date.now() - start.current, e: `${type}:${aim}:${outcome}` });
    setTimeout(() => {
      setHist((h) => [{ v: outcome === "goal" ? "But" : outcome === "save" ? "Arrêt" : "À côté", win: outcome === "goal" }, ...h].slice(0, 12));
      if (outcome === "goal") { snd("win"); setGoals((g) => g + 1); setMult((m) => Math.floor(m * shotMult(type, base) * 100) / 100); }
      else {
        snd("lose");
        toast.error(outcome === "save" ? "Arrêté par le gardien !" : "Le tir passe à côté !");
        lose(stake);
        void recordRound({ game: "Penalty Shoot", startedAt: start.current, stakes: [stake], multiplier: mult, result: "loss", payout: 0, events: events.current });
        setGoals(0); setMult(1);
      }
      setTimeout(() => { setShot(null); setBusy(false); }, 750);
    }, s.ms + 150);
  };
  const cash = () => {
    const w = grossWin(stake, mult); pay(w, "Penalty Shoot"); snd("cashout");
    void recordRound({ game: "Penalty Shoot", startedAt: start.current, stakes: [stake], multiplier: mult, result: "win", payout: w, events: events.current });
    setGoals(0); setMult(1);
  };

  const d = shot ? ZONES[shot.dive]! : null;
  const dx = d ? (d.x - 50) * 0.9 : 0, dy = d ? (d.y - 62) * 0.8 : 0;
  const rot = d ? (d.x < 40 ? -75 : d.x > 60 ? 75 : 0) : 0;
  const target = shot ? ZONES[shot.aim]! : null;
  const ball = !shot ? { x: 50, y: 92, s: 1 } : shot.outcome === "miss" ? { x: target!.x < 50 ? -4 : target!.x > 50 ? 104 : 50, y: shot.type === "lob" ? 2 : 8, s: 0.6 } : shot.outcome === "save" ? { x: 8 + target!.x * 0.84 + (target!.x < 50 ? 8 : -8), y: 12 + target!.y * 0.58 + 18, s: 0.7 } : { x: 8 + target!.x * 0.84, y: 12 + target!.y * 0.58, s: 0.6 };

  return (
    <div className="space-y-3">
      <History items={hist} />
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg border" style={{ background: "linear-gradient(180deg,#0e1a2e 0%,#1c2f4d 30%,#22543a 62%,#2f7a4e 100%)" }}>
        {/* stadium lights + crowd */}
        <div className="absolute inset-x-0 top-0 h-[14%] bg-[repeating-linear-gradient(90deg,#2b3a55_0_6px,#3a4c6d_6px_9px,#1f2b42_9px_14px)] opacity-70" />
        {[12, 88].map((l) => <div key={l} className="absolute top-1 size-3 rounded-full bg-white shadow-[0_0_30px_12px_rgba(255,255,255,.35)]" style={{ left: `${l}%` }} />)}
        {/* pitch stripes + box */}
        <div className="absolute inset-x-0 bottom-0 h-[38%] bg-[repeating-linear-gradient(90deg,transparent_0_12%,rgba(255,255,255,.05)_12%_24%)]" />
        <div className="absolute bottom-[6%] left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-white/80" />
        {/* goal */}
        <div className="absolute inset-x-[8%] top-[12%] h-[58%] rounded-t-sm border-[5px] border-b-0 border-white bg-[repeating-linear-gradient(0deg,transparent_0_9px,rgba(255,255,255,.18)_9px_10px),repeating-linear-gradient(90deg,transparent_0_9px,rgba(255,255,255,.18)_9px_10px)]">
          {ZONES.map((z, i) => (
            <button key={i} onClick={() => shoot(i)} disabled={busy} aria-label={`Viser zone ${i + 1}`}
              className="press absolute size-11 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-white/60 bg-white/5 hover:bg-white/20 disabled:opacity-30" style={{ left: `${z.x}%`, top: `${z.y}%` }} />
          ))}
          {/* keeper: idle sway, then a dive toward the chosen zone */}
          <div className={cn("absolute bottom-0 left-1/2 h-[64%] w-[24%]", !shot && "animate-[keeperidle_1.6s_ease-in-out_infinite]")}
            style={{ transform: `translateX(-50%) translate(${dx}%, ${dy}%) rotate(${rot}deg)`, transformOrigin: "50% 90%", transition: shot ? `transform ${Math.max(300, SHOTS[shot.type].ms - 80)}ms cubic-bezier(.2,.8,.3,1)` : "transform .4s" }}>
            <Keeper shirt={gk} dive={!!shot} />
          </div>
        </div>
        {/* shooter, seen from behind: run-up then strike */}
        <div key={shot ? "kick" : "idle"} className="pointer-events-none absolute bottom-[-6%] left-[30%] h-[40%]" style={{ animation: shot ? "kickrun .22s ease-out both" : "breathe 2.4s ease-in-out infinite" }}>
          <Shooter shirt={shirt} kicking={!!shot} />
        </div>
        {/* ball */}
        <div className="absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_35%_35%,#fff,#ddd_55%,#999)] shadow-md"
          style={{ left: `${ball.x}%`, top: `${ball.y}%`, transform: `translate(-50%,-50%) scale(${ball.s}) rotate(${shot ? 540 : 0}deg)`, transition: shot ? `all ${SHOTS[shot.type].ms}ms ${shot.type === "lob" ? "cubic-bezier(.3,-0.6,.6,1)" : "cubic-bezier(.15,.7,.3,1)"}` : "none" }} />
        {shot && !busy ? null : shot && <div className={cn("absolute inset-x-0 bottom-[8%] text-center font-display text-2xl font-bold text-white [text-shadow:0_2px_10px_rgba(0,0,0,.6)]", "animate-[feedin_.3s_ease-out]")} style={{ animationDelay: `${SHOTS[shot.type].ms}ms`, animationFillMode: "both" }}>{shot.outcome === "goal" ? "BUT !" : shot.outcome === "save" ? "ARRÊT !" : "À CÔTÉ"}</div>}
        <div className="num absolute right-2 top-2 rounded border bg-background/80 px-2 py-0.5 text-xs">Buts {goals} · x{mult.toFixed(2)}</div>
      </div>
      <div className="grid grid-cols-3 gap-1 rounded-lg border p-1">
        {(Object.keys(SHOTS) as ShotType[]).map((t) => (
          <button key={t} onClick={() => setType(t)} disabled={busy} className={cn("press rounded-md py-1.5 text-xs", type === t ? "bg-foreground text-background" : "text-muted-foreground")}>
            {SHOTS[t].label}<div className="num text-[10px] opacity-80">x{shotMult(t, base).toFixed(2)}/but</div>
          </button>
        ))}
      </div>
      <p className="text-center text-[11px] text-muted-foreground">Touchez une zone pour tirer. Arrêt {Math.round(SHOTS[type].save(base) * 100)} % · tir à côté {Math.round(SHOTS[type].miss * 100)} % · RTP {Math.round(PENALTY_RTP * 100)} %.</p>
      <div className="space-y-3 rounded-lg border p-3"><StakeInput stake={stake} setStake={setStake} disabled={goals > 0} />
        <ActionButton tone="amber" disabled={!goals || busy} onClick={cash}>Encaisser {goals ? fmtF(grossWin(stake, mult)) : ""}</ActionButton></div>
    </div>
  );
}

const SKIN = "#7a4a2b", SKIN_D = "#5e3820";

/** Goalkeeper facing the shooter: ready stance, or arms stretched for a dive. */
function Keeper({ shirt, dive }: { shirt: string; dive: boolean }) {
  return (
    <svg viewBox="-20 -10 80 100" className="size-full overflow-visible drop-shadow-[0_6px_6px_rgba(0,0,0,.45)]" aria-hidden="true">
      {/* arms + gloves */}
      {dive ? <>
        <path d="M10 26 L2 -2" stroke={shirt} strokeWidth="7" strokeLinecap="round" /><path d="M30 26 L38 -2" stroke={shirt} strokeWidth="7" strokeLinecap="round" />
        <ellipse cx="1" cy="-5" rx="5" ry="6" fill="#fff" stroke="#3ddc84" strokeWidth="1.5" /><ellipse cx="39" cy="-5" rx="5" ry="6" fill="#fff" stroke="#3ddc84" strokeWidth="1.5" />
      </> : <>
        <path d="M10 27 Q0 32 -6 40" stroke={shirt} strokeWidth="7" strokeLinecap="round" fill="none" /><path d="M30 27 Q40 32 46 40" stroke={shirt} strokeWidth="7" strokeLinecap="round" fill="none" />
        <ellipse cx="-8" cy="43" rx="5" ry="6" fill="#fff" stroke="#3ddc84" strokeWidth="1.5" /><ellipse cx="48" cy="43" rx="5" ry="6" fill="#fff" stroke="#3ddc84" strokeWidth="1.5" />
      </>}
      {/* legs: bent knees when ready */}
      <path d={dive ? "M15 56 L13 78 M25 56 L27 78" : "M15 56 L8 68 L12 80 M25 56 L32 68 L28 80"} stroke={SKIN} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d={dive ? "M13 72 L13 80 M27 72 L27 80" : "M10 74 L12 80 M30 74 L28 80"} stroke="#f2f2f2" strokeWidth="6.5" strokeLinecap="round" />
      <path d="M7 82 h9 M24 82 h9" stroke="#111" strokeWidth="4" strokeLinecap="round" />
      {/* torso */}
      <path d="M8 24 Q20 19 32 24 L33 50 Q20 53 7 50 Z" fill={shirt} />
      <path d="M8 34 h25" stroke="#00000022" strokeWidth="2" />
      <text x="20" y="44" textAnchor="middle" fontSize="10" fontWeight="800" fill="#ffffffcc">1</text>
      <path d="M8 49 h25 l1 9 h-11 l-3 -4 l-3 4 h-10z" fill="#1b1b1b" />
      {/* head */}
      <rect x="17" y="17" width="6" height="5" fill={SKIN_D} />
      <circle cx="20" cy="11" r="8" fill={SKIN} />
      <path d="M12 9 Q13 2 20 2 Q27 2 28 9 Q24 6 20 6 Q16 6 12 9z" fill="#111" />
      <circle cx="17" cy="11" r="1.1" fill="#111" /><circle cx="23" cy="11" r="1.1" fill="#111" />
      <path d={dive ? "M17 15.5 Q20 13.5 23 15.5" : "M17.5 15 h5"} stroke="#3a1f10" strokeWidth="1" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** Penalty taker seen from behind; the right leg swings through the ball. */
function Shooter({ shirt, kicking }: { shirt: string; kicking: boolean }) {
  return (
    <svg viewBox="0 0 60 110" className="h-full w-auto overflow-visible drop-shadow-[0_8px_8px_rgba(0,0,0,.5)]" aria-hidden="true">
      <ellipse cx="30" cy="108" rx="20" ry="3" fill="#00000040" />
      {/* standing leg */}
      <path d="M24 62 L22 98" stroke={SKIN} strokeWidth="8" strokeLinecap="round" />
      <path d="M22 88 L22 100" stroke="#fff" strokeWidth="8.5" strokeLinecap="round" /><path d="M16 104 h10" stroke="#111" strokeWidth="5" strokeLinecap="round" />
      {/* kicking leg */}
      <g style={{ transformOrigin: "36px 62px", animation: kicking ? "kickleg .45s ease-out both" : "none" }}>
        <path d="M36 62 L40 98" stroke={SKIN} strokeWidth="8" strokeLinecap="round" />
        <path d="M40 88 L40 100" stroke="#fff" strokeWidth="8.5" strokeLinecap="round" /><path d="M37 104 h10" stroke="#111" strokeWidth="5" strokeLinecap="round" />
      </g>
      {/* shorts */}
      <path d="M17 54 h26 l2 14 h-12 l-3 -5 l-3 5 h-12z" fill="#fff" />
      {/* arms */}
      <path d={kicking ? "M15 30 L4 44" : "M15 30 L11 54"} stroke={SKIN} strokeWidth="6" strokeLinecap="round" />
      <path d={kicking ? "M45 30 L56 22" : "M45 30 L49 54"} stroke={SKIN} strokeWidth="6" strokeLinecap="round" />
      {/* shirt back with number */}
      <path d="M14 26 Q30 20 46 26 L44 56 h-28z" fill={shirt} />
      <path d="M14 26 l-3 10 l6 2z M46 26 l3 10 l-6 2z" fill={shirt} />
      <text x="30" y="47" textAnchor="middle" fontSize="15" fontWeight="900" fill="#fff">10</text>
      {/* head from behind */}
      <rect x="27" y="17" width="6" height="6" fill={SKIN_D} />
      <circle cx="30" cy="11" r="9" fill={SKIN} />
      <path d="M21 11 Q21 1 30 1 Q39 1 39 11 Q39 16 35 18 Q30 15 25 18 Q21 16 21 11z" fill="#111" />
    </svg>
  );
}
