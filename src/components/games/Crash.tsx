import { askTopUp } from "@/lib/store";
import { NumberField } from "@/components/fg/NumberField";
import { useContext, useEffect, useRef, useState } from "react";
import { GameSlug } from "./StakePanel";
import { themeFor } from "@/lib/game-themes";
import { gameBySlug } from "@/lib/games";
import { Square, Play, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { StakeInput, ActionButton, History, useBet } from "./StakePanel";
import { fmtF } from "@/lib/format";
import { grossWin, MIN_STAKE } from "@/lib/rules";
import { recordRound, type RoundEvent } from "@/lib/rounds";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

import { useTimers } from "@/lib/use-timers";
import { CrashCrowd } from "./CrashCrowd";

type Phase = "wait" | "fly" | "crash";
/** Crash point with a 96 % RTP: P(crash >= m) = 0.96 / m. Independent of the player's history. */
export const drawCrash = (u = Math.random()) => Math.max(1, Math.floor((0.96 / (1 - u)) * 100) / 100);

/** Champ « cote cible » : on peut tout effacer et retaper sa cote ; la valeur n'est validée (min 1,01) qu'en quittant le champ. */
function AutoOddInput({ label, value, onCommit }: { label: string; value: number; onCommit: (n: number) => void }) {
  const [txt, setTxt] = useState<string | null>(null);
  const parse = (t: string) => { const n = Number(t.replace(",", ".").trim()); return Number.isFinite(n) && n > 0 ? n : NaN; };
  const commit = () => {
    if (txt === null) return;
    const n = parse(txt);
    if (Number.isFinite(n)) onCommit(Math.min(1000, Math.max(1.01, Math.round(n * 100) / 100)));
    setTxt(null);
  };
  return (
    <input
      aria-label={label} inputMode="decimal" value={txt ?? String(value)}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        const t = e.target.value.replace(/[^0-9.,]/g, "");
        setTxt(t);
        const n = parse(t);
        if (Number.isFinite(n) && n >= 1.01) onCommit(Math.min(1000, Math.round(n * 100) / 100));
      }}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
      className="num w-full min-w-0 bg-transparent outline-hidden"
    />
  );
}

type Slot = { stake: number; auto: number; useAuto: boolean; queued: boolean; live?: { stake: number; out?: number | undefined } | undefined };
const newSlot = (stake: number): Slot => ({ stake, auto: 2, useAuto: false, queued: false });
type AutoCfg = { on: boolean; rounds: number; budget: number; lossLimit: number; stopOnWin: number; played: number; spent: number; net: number };

export function Crash({ variant = "plane" }: { variant?: "plane" | "rocket" | undefined }) {
  const { take, pay, balance } = useBet();
  const { lose } = useStore();
  const slug = useContext(GameSlug);
  const th = themeFor(slug);
  const name = gameBySlug(slug)?.name ?? (variant === "plane" ? "Free Plane" : "Fox Rocket");
  const [phase, setPhase] = useState<Phase>("wait");
  const [count, setCount] = useState(5);
  const [mult, setMult] = useState(1);
  const [slots, setSlots] = useState<[Slot, Slot]>([newSlot(500), newSlot(1000)]);
  const slotsRef = useRef(slots); slotsRef.current = slots;
  const [hist, setHist] = useState<number[]>([]);
  const [showAuto, setShowAuto] = useState(false);
  const [auto, setAuto] = useState<AutoCfg>({ on: false, rounds: 10, budget: 10000, lossLimit: 5000, stopOnWin: 0, played: 0, spent: 0, net: 0 });
  const autoRef = useRef(auto); autoRef.current = auto;
  const crashAt = useRef(2);
  const roundStart = useRef(0);
  const events = useRef<RoundEvent[]>([]);
  const { later, snd } = useTimers();
  const phaseRef = useRef(phase); phaseRef.current = phase;
  const multRef = useRef(mult); multRef.current = mult;
  const payRef = useRef(pay); payRef.current = pay;
  // En quittant la page : le son de vol est coupé, et une mise encore en vol est encaissée au multiplicateur du moment
  // (jamais de mise prélevée sans résultat).
  useEffect(() => () => {
    if (phaseRef.current !== "fly") return;
    const m = multRef.current;
    slotsRef.current.forEach((s, i) => { if (s.live && !s.live.out) payRef.current(grossWin(s.live.stake, m), `${name} · mise ${i + 1}`); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const upd = (i: 0 | 1, p: Partial<Slot>) => setSlots((s) => { const n = [...s] as [Slot, Slot]; n[i] = { ...n[i], ...p }; slotsRef.current = n; return n; });

  useEffect(() => {
    if (phase !== "wait") return;
    setCount(5);
    // auto-play queues both enabled slots for the next round, within budget / loss limits
    const a = autoRef.current;
    if (a.on) {
      const cost = slotsRef.current.reduce((x, s) => x + (s.useAuto ? s.stake : 0), 0);
      const stop = a.played >= a.rounds ? "Nombre de parties atteint" : a.spent + cost > a.budget ? "Budget maximal atteint" : -a.net >= a.lossLimit ? "Limite de pertes atteinte" : a.stopOnWin > 0 && a.net >= a.stopOnWin ? "Objectif de gain atteint" : cost === 0 ? "Activez le retrait auto sur au moins une mise" : cost > balance ? "Solde insuffisant" : "";
      if (stop) { setAuto((x) => ({ ...x, on: false })); toast(`Relance automatique arrêtée : ${stop}`); }
      else slotsRef.current.forEach((s, i) => { if (s.useAuto) upd(i as 0 | 1, { queued: true }); });
    }
    const t = setInterval(() => setCount((c) => {
      if (c <= 1) { clearInterval(t); crashAt.current = drawCrash(); setMult(1); roundStart.current = Date.now(); events.current = [{ t: 0, e: "takeoff" }]; setPhase("fly"); return 0; }
      return c - 1;
    }), 1000);
    return () => clearInterval(t);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // place queued bets at takeoff (each slot debited once: guarded by `live`)
  useEffect(() => {
    if (phase !== "fly") return;
    let spent = 0;
    slotsRef.current.forEach((s, i) => {
      if (!s.queued || s.live) return;
      if (s.stake < MIN_STAKE) { upd(i as 0 | 1, { queued: false }); toast.error(`Mise minimum ${fmtF(MIN_STAKE)}`); return; }
      if (take(s.stake, `${name} · mise ${i + 1}`)) { upd(i as 0 | 1, { queued: false, live: { stake: s.stake } }); spent += s.stake; events.current.push({ t: 0, e: `bet${i + 1}`, v: s.stake }); }
      else { upd(i as 0 | 1, { queued: false }); askTopUp(); }
    });
    if (autoRef.current.on && spent) setAuto((a) => ({ ...a, spent: a.spent + spent }));
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (phase !== "fly") return;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const m = Math.floor(Math.pow(Math.E, 0.00012 * (now - start)) * 100) / 100;
      if (m >= crashAt.current) {
        const c = crashAt.current;
        snd("crash"); setMult(c); setPhase("crash");
        setHist((h) => [c, ...h].slice(0, 15));
        events.current.push({ t: Date.now() - roundStart.current, e: "crash", v: c });
        const ss = slotsRef.current.map((s) => s.live).filter(Boolean) as { stake: number; out?: number }[];
        if (ss.length) {
          const payout = ss.reduce((x, s) => x + (s.out ? grossWin(s.stake, s.out) : 0), 0);
          const staked = ss.reduce((x, s) => x + s.stake, 0);
          const lost = ss.filter((s) => !s.out).reduce((x, s) => x + s.stake, 0);
          if (lost && !payout) lose(lost);
          if (autoRef.current.on) setAuto((a) => ({ ...a, played: a.played + 1, net: a.net + payout - staked }));
          void recordRound({ game: name, startedAt: roundStart.current, stakes: ss.map((s) => s.stake), multiplier: c, result: payout > 0 ? "win" : "loss", payout, events: events.current });
        }
        later(() => { setSlots((s) => { const n: [Slot, Slot] = [{ ...s[0], live: undefined }, { ...s[1], live: undefined }]; slotsRef.current = n; return n; }); setPhase("wait"); }, 2500);
        return;
      }
      setMult(m);
      slotsRef.current.forEach((s, i) => { if (s.live && !s.live.out && s.useAuto && m >= s.auto) cashout(i as 0 | 1, s.auto); });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Son pendant le vol : un battement (fichier tick.mp3) qui s'accélère à mesure que l'avion monte.
  useEffect(() => {
    if (phase !== "fly") return;
    let id: ReturnType<typeof setTimeout>;
    const beat = () => {
      snd("tick");
      id = setTimeout(beat, Math.max(110, 480 - Math.log(multRef.current) * 190));
    };
    id = setTimeout(beat, 250);
    return () => clearTimeout(id);
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Compte à rebours : un tick pour chacune des 3 dernières secondes avant le décollage.
  useEffect(() => {
    if (phase === "wait" && count >= 1 && count <= 3) snd("tick");
  }, [count, phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const cashout = (i: 0 | 1, m = mult) => {
    const s = slotsRef.current[i];
    if (!s.live || s.live.out || phase === "crash") return;
    const win = grossWin(s.live.stake, m);
    upd(i, { live: { ...s.live, out: m } });
    snd("cashout"); pay(win, `${name} · mise ${i + 1}`);
    events.current.push({ t: Date.now() - roundStart.current, e: `cashout${i + 1}`, v: m });
  };

  const progress = Math.min(1, Math.log(mult) / Math.log(10));
  // Point de départ = l'avion posé sur la piste (bien visible), arrivée en haut à droite.
  const X0 = 20, Y0 = 84;
  const x = X0 + progress * 66, y = Y0 - progress * 64;
  const color = th?.accent ?? (variant === "plane" ? "#ff5a3c" : "#7cc4ff");
  // Nose follows the flight path: tangent of the curve at its tip, in pixels of a 16:9 box.
  const cx = X0 + (x - X0) * 0.6;
  const tdx = (x - cx) * 16, tdy = (y - Y0) * 9;
  const raw = tdx > 0.5 ? (Math.atan2(tdy, tdx) * 180) / Math.PI : 0;
  // Keep a natural climbing attitude instead of pointing straight up.
  const climb = Math.max(variant === "plane" ? -28 : -50, raw);
  const speed = phase === "fly" ? Math.max(1.2, 8 - progress * 6) : 0;

  return (
    <div className="space-y-3">
      <History items={hist.map((h) => ({ v: `x${h.toFixed(2)}`, win: h >= 2 }))} />
      <div className={cn("relative aspect-[16/9] overflow-hidden rounded-lg border", phase === "crash" && "animate-[fxshake_.6s_ease-out]")}
        style={{ background: th?.sky ?? (variant === "plane" ? "linear-gradient(180deg,#0b2a5b 0%,#2f6db5 45%,#8cc1ea 78%,#f4c98a 100%)" : "radial-gradient(ellipse at 50% 120%,#3b1d6e 0%,#0c0a24 55%,#04030d 100%)") }}>
        {variant === "plane" ? <>
          {/* clouds (two layers, parallax) */}
          {[0, 1].map((l) => (
            <div key={l} className="absolute inset-x-0 flex w-[200%]" style={{ top: l ? "52%" : "18%", opacity: l ? 0.9 : 0.55, animation: speed ? `clouds ${speed * (l ? 1 : 2)}s linear infinite` : "none" }}>
              {Array.from({ length: 8 }, (_, k) => <div key={k} className="mx-6 h-6 w-24 shrink-0 rounded-full bg-white/80 blur-[2px]" style={{ transform: `scale(${0.6 + ((k * 37) % 10) / 10})` }} />)}
            </div>
          ))}
          {/* horizon + hills */}
          <svg viewBox="0 0 100 20" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[18%] w-full"><path d="M0 12 Q15 4 30 10 T60 9 T100 8 V20 H0Z" fill="#2c5e3f" /><path d="M0 16 Q20 10 45 15 T100 13 V20 H0Z" fill="#1d4430" /></svg>
        </> : <>
          {Array.from({ length: 40 }, (_, k) => <span key={k} className="absolute size-0.5 rounded-full bg-white" style={{ left: `${(k * 53) % 100}%`, top: `${(k * 31) % 90}%`, opacity: 0.3 + (k % 5) / 7 }} />)}
          <div className="absolute -bottom-10 left-1/2 h-24 w-[140%] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(ellipse,#6d3bd1_0%,transparent_70%)] opacity-60" />
        </>}
        {/* speed lines */}
        {phase === "fly" && Array.from({ length: 6 }, (_, k) => <span key={k} className="absolute h-px w-16 bg-white/60" style={{ top: `${15 + k * 12}%`, animation: `speedline ${0.5 + (k % 3) * 0.25}s linear infinite`, animationDelay: `${k * 0.13}s` }} />)}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
          {phase !== "wait" && <path d={`M${X0} ${Y0} Q ${cx} ${Y0} ${x} ${y}`} stroke={color} strokeWidth="1.1" fill="none" strokeDasharray={phase === "crash" ? "2 2" : undefined} />}
        </svg>
        {phase === "wait" && <Boarding />}
        {(
          <div className="absolute w-[18%] max-w-28" style={{ left: `${x}%`, top: `${y}%`,
            transform: phase === "crash" ? (variant === "plane" ? `translate(120%,-260%) rotate(${climb - 25}deg)` : `translate(-50%,-50%) scale(1.4)`) : `translate(-62%,-50%) rotate(${climb}deg)`,
            transition: phase === "crash" ? "transform .9s cubic-bezier(.5,0,.9,.4), opacity .9s" : "none", opacity: phase === "crash" ? 0 : 1 }}>
            <img src={`/g/${variant}.webp`} alt="" className="w-full drop-shadow-[0_6px_10px_rgba(0,0,0,.5)]" style={{ transform: variant === "plane" ? "rotate(12deg)" : "rotate(45deg)" }} />
          </div>
        )}
        {phase === "crash" && <div className="absolute size-16 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,#ffd36b,#ff5a3c_45%,transparent_70%)] animate-[fxflash_1s_ease-out_forwards]" style={{ left: `${x}%`, top: `${y}%` }} />}
        <div className={cn("absolute inset-0 flex flex-col items-center text-white [text-shadow:0_2px_12px_rgba(0,0,0,.5)]", phase === "wait" ? "justify-start pt-[6%]" : "justify-center")}>
          {phase === "wait" ? (
            <><div className="eyebrow text-white/80">Décollage dans</div><div className="num font-display text-4xl font-bold">{count}s</div></>
          ) : (
            <div className={`num font-display text-5xl font-bold ${phase === "crash" ? "text-[#ff6b5a]" : ""}`}>x{mult.toFixed(2)}</div>
          )}
          {phase === "crash" && <div className="mt-1 text-sm font-semibold">{variant === "plane" ? "Envolé !" : "Explosé !"}</div>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {slots.map((s, idx) => {
          const i = idx as 0 | 1;
          return (
            <div key={i} className="space-y-1.5 rounded-lg border p-2" data-testid={`bet-slot-${i + 1}`}>
              <div className="eyebrow">Mise {i + 1}</div>
              <StakeInput compact stake={s.stake} setStake={(n) => upd(i, { stake: n })} disabled={!!s.live || s.queued} />
              <label className="flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-[11px]">
                <input type="checkbox" checked={s.useAuto} onChange={(e) => upd(i, { useAuto: e.target.checked })} className="accent-[var(--color-primary)]" />Retrait auto x
                <AutoOddInput label={`Cote cible mise ${i + 1}`} value={s.auto} onCommit={(n) => upd(i, { auto: n })} />
              </label>
              {s.live && !s.live.out && phase === "fly" ? (
                <ActionButton compact tone="amber" onClick={() => cashout(i)}>Encaisser {fmtF(grossWin(s.live.stake, mult))}</ActionButton>
              ) : s.live?.out ? (
                <ActionButton compact disabled onClick={() => {}}>x{s.live.out.toFixed(2)} · {fmtF(grossWin(s.live.stake, s.live.out))}</ActionButton>
              ) : s.queued ? (
                <ActionButton compact tone="loss" onClick={() => upd(i, { queued: false })}>Annuler</ActionButton>
              ) : (
                <ActionButton compact disabled={!!s.live} onClick={() => upd(i, { queued: true })}>{phase !== "wait" ? "Tour suivant" : `Miser ${fmtF(s.stake)}`}</ActionButton>
              )}
            </div>
          );
        })}
      </div>

      <div className="rounded-lg border p-2 text-xs">
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              if (auto.on) { setAuto((a) => ({ ...a, on: false })); setSlots((s) => [{ ...s[0], queued: false }, { ...s[1], queued: false }]); }
              else setAuto((a) => ({ ...a, on: true, played: 0, spent: 0, net: 0 }));
            }}
            aria-pressed={auto.on}
            className={cn("press flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold", auto.on ? "bg-loss text-destructive-foreground" : "bg-primary text-primary-foreground")}
          >
            {auto.on ? <><Square className="size-4" />Arrêter · <span className="num">{auto.played}/{auto.rounds}</span></> : <><Play className="size-4" />Relance auto</>}
          </button>
          <button aria-label="Réglages de la relance automatique" aria-expanded={showAuto} onClick={() => setShowAuto((v) => !v)} className="press flex size-10 items-center justify-center rounded-lg border">
            <Settings2 className="size-4" />
          </button>
        </div>
        {auto.on && <div className="num mt-1 text-center text-muted-foreground">net {fmtF(auto.net)}</div>}
        {showAuto && (
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([["Parties", "rounds"], ["Budget max", "budget"], ["Limite de pertes", "lossLimit"], ["Arrêt si gain ≥", "stopOnWin"]] as const).map(([l, k]) => (
              <label key={k} className="rounded-md border p-2"><div className="text-muted-foreground">{l}</div>
                <NumberField disabled={auto.on} value={auto[k]} onValue={(n) => setAuto((a) => ({ ...a, [k]: n }))} className="num w-full bg-transparent text-sm outline-hidden" /></label>
            ))}
          </div>
        )}
      </div>

      <CrashCrowd phase={phase} mult={phase === "crash" ? mult : Math.floor(mult * 10) / 10} />
    </div>
  );
}

/** Side-view propeller plane pointing right; the propeller spins while flying. */
function PlaneArt({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 120 60" className="w-full drop-shadow-[0_6px_10px_rgba(0,0,0,.45)]" aria-hidden="true">
      <path d="M14 26 L4 8 h10 l16 16z" fill={color} />
      <path d="M8 30 h-6 l4 -6z" fill={color} opacity=".8" />
      <path d="M10 24 C 30 18, 80 16, 100 22 C 110 25, 112 33, 100 36 C 80 41, 30 40, 10 34 Z" fill="#f4f6fb" />
      <path d="M10 31 C 40 36, 80 36, 104 32 C 100 36, 80 41, 30 40, 10 34 Z" fill={color} />
      <path d="M86 21 C 92 20, 98 22, 101 25 h-15z" fill="#5fb3ff" stroke="#1d3b66" strokeWidth=".8" />
      {[34, 44, 54, 64, 74].map((cx) => <circle key={cx} cx={cx} cy="26" r="2.2" fill="#1d3b66" />)}
      <path d="M46 30 L70 30 L56 54 h-9z" fill={color} stroke="#00000033" strokeWidth=".8" />
      <path d="M50 26 L66 26 L58 12 h-6z" fill={color} opacity=".55" />
      <circle cx="108" cy="29" r="3.5" fill="#333" />
      <g style={{ transformOrigin: "108px 29px", animation: "propspin .12s linear infinite" }}>
        <rect x="106.5" y="12" width="3" height="34" rx="1.5" fill="#222" opacity=".75" />
      </g>
    </svg>
  );
}

/** Rocket pointing right with a flickering exhaust flame. */
function RocketArt({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 120 60" className="w-full drop-shadow-[0_6px_14px_rgba(0,0,0,.5)]" aria-hidden="true">
      <g style={{ transformOrigin: "26px 30px", animation: "flame .15s ease-in-out infinite alternate" }}>
        <path d="M28 22 C 10 24, 2 30, 0 30 C 2 30, 10 36, 28 38z" fill="#ffb020" />
        <path d="M28 25 C 16 27, 12 30, 10 30 C 12 30, 16 33, 28 35z" fill="#fff3b0" />
      </g>
      <path d="M28 20 h52 C 98 20, 110 26, 116 30 C 110 34, 98 40, 80 40 h-52z" fill="#eef1f7" />
      <path d="M96 22 C 106 24, 112 28, 116 30 C 112 32, 106 36, 96 38z" fill={color} />
      <circle cx="74" cy="30" r="6" fill="#5fb3ff" stroke="#1d3b66" strokeWidth="2" />
      <path d="M30 20 L 22 6 h12 l12 14z M30 40 L22 54 h12 l12 -14z" fill={color} />
      <rect x="40" y="27" width="20" height="6" rx="3" fill={color} opacity=".6" />
    </svg>
  );
}

/** Embarquement : des silhouettes marchent sur la piste et montent dans l'appareil pendant le compte à rebours. */
function Boarding() {
  return (
    <>
      <svg viewBox="0 0 20 14" className="absolute w-[3.4%]" style={{ left: "13.2%", bottom: "8%" }} aria-hidden="true">
        <path d="M0 14 L20 0 V14z" fill="#cfd6e4" opacity=".9" />
        <path d="M0 14 L20 0" stroke="#7b88a3" strokeWidth="1.2" />
      </svg>
      {Array.from({ length: 6 }, (_, k) => (
        <span key={k} className="absolute w-[2.4%]" style={{ left: "-4%", bottom: "8%", opacity: 0, animation: "board 2.8s ease-in both", animationDelay: `${k * 0.4}s` }} aria-hidden="true">
          <svg viewBox="0 0 10 24" className="w-full" style={{ animation: "pbob .35s ease-in-out infinite alternate", animationDelay: `${(k % 3) * 0.1}s` }}>
            <circle cx="5" cy="4" r="3.2" fill="#0b1a33" />
            <path d="M1.5 9 Q5 7 8.5 9 L9 16 H7.2 L7 24 H5.4 L5 17.5 L4.6 24 H3 L2.8 16 H1z" fill="#0b1a33" />
          </svg>
        </span>
      ))}
    </>
  );
}
