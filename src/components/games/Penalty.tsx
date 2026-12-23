import { useContext, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { aimAt, startScene, type Play, type Shot } from "./penalty-scene";
import { StakeInput, History, useBet, GameSlug } from "./StakePanel";
import { themeFor } from "@/lib/game-themes";
import { db } from "@/lib/db";
import { supabase } from "@/lib/supabase/client";
import { sfx } from "@/lib/sfx";
import { askTopUp, useStore, type ServerState } from "@/lib/store";
import { useSettings } from "@/lib/settings";
import { FREE_ROUND_MAX_STAKE, PENALTY_RTP, PENALTY_SAVE, grossWin } from "@/lib/rules";
import { fmtF } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Probabilité d'arrêt et de tir raté par type de tir. Le serveur (SQL 027) applique les mêmes. */
const SHOTS: Record<Shot, { label: string; save: (p: number) => number; miss: number; path: string }> = {
  place: { label: "Placé", save: (p) => p, miss: 0, path: "M3 19C6 9 12 6 20 6" },
  power: { label: "Puissant", save: (p) => p * 0.8, miss: 0.08, path: "M13 2 5 14h6l-1 8 9-13h-6z" },
  lob: { label: "Piqué", save: (p) => p * 0.6, miss: 0.18, path: "M3 20C7 1 17 1 20 15" },
};
/** Multiplier per goal for a shot type, keeping the announced RTP. */
export const shotMult = (type: Shot, base: number) => { const s = SHOTS[type]; return Math.floor((PENALTY_RTP / (1 - s.save(base) - s.miss)) * 100) / 100; };

type Outcome = "goal" | "save" | "miss";
type Run = { id: string; stake: number; mult: number; goals: number; status?: "open" | "lost" | "cashed" };
type ShotReply = ServerState & { outcome: Outcome; run: Run };

const errorText = (e: { message: string; code?: string }) =>
  e.code === "PGRST202" || /could not find the function/i.test(e.message) ? "Le penalty est en cours de mise à jour. Réessayez plus tard."
  : /game disabled/i.test(e.message) ? "Ce jeu est désactivé pour le moment."
  : /bad stake/i.test(e.message) ? "La mise doit être entre 100 F et 5 000 000 F."
  : /not signed in|forbidden|jwt/i.test(e.message) ? "Connectez-vous pour jouer."
  : "Connexion interrompue. Vérifiez votre réseau puis réessayez.";

export function Penalty() {
  const { balance, freeRounds, battery } = useBet();
  const { serverAction, lose, set, ready } = useStore();
  const { games } = useSettings();
  const slug = useContext(GameSlug) || "penalty";
  const base = PENALTY_SAVE[games["penalty"]?.difficulty ?? "normal"];
  const [stake, setStake] = useState(500);
  const [type, setType] = useState<Shot>("place");
  const [run, setRun] = useState<Run | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ kind: Outcome | "cash"; amount: number; key: number } | null>(null);
  const [hist, setHist] = useState<{ v: string; win: boolean }[]>([]);
  const lock = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  /** La série en cours est gardée par le serveur : on la retrouve en revenant sur le jeu. */
  const reload = async () => {
    const uid = (await supabase.auth.getSession()).data.session?.user.id;
    if (!uid) return;
    const { data } = await db.from("penalty_runs").select("id, stake, mult, goals").eq("user_id", uid).eq("slug", slug).eq("status", "open").maybeSingle();
    if (alive.current) setRun(data ? { id: data.id as string, stake: Number(data.stake), mult: Number(data.mult), goals: Number(data.goals) } : null);
  };
  useEffect(() => { setRun(null); if (ready) void reload(); }, [slug, ready]);

  const kit = themeFor(slug)?.kit ?? ["#c81e2b", "#1f9d55"];
  const canvas = useRef<HTMLCanvasElement>(null);
  const effects = useRef<HTMLCanvasElement>(null);
  const finish = useRef<(() => void) | null>(null);
  const play = useRef<Play | null>(null);
  const [unsupported, setUnsupported] = useState(false);
  useEffect(() => startScene(canvas.current!, effects.current!, play, finish, kit, () => setUnsupported(true)), [kit[0], kit[1]]);

  const release = () => { lock.current = false; setBusy(false); };
  const shoot = async (aim: number) => {
    if (lock.current) return;
    const free = !run && stake <= FREE_ROUND_MAX_STAKE && freeRounds > 0 && battery > 0;
    if (!run && !free && stake > balance) { askTopUp(); return; }
    lock.current = true; setBusy(true); setResult(null);
    const { data, error } = await serverAction<ShotReply>(() => db.rpc("penalty_shot", { _slug: slug, _stake: stake, _shot: type, _aim: aim }));
    if (!alive.current) return;
    if (error) {
      release();
      if (/insufficient/i.test(error.message)) askTopUp(); else toast.error(errorText(error));
      void reload();
      return;
    }
    if (!run) sfx("play");
    play.current = { t0: performance.now(), aim, type, outcome: data.outcome };
    finish.current = () => {
      finish.current = null;
      if (!alive.current) return;
      const goal = data.outcome === "goal";
      const next = goal ? { ...data.run, mult: Number(data.run.mult) } : null;
      setRun(next);
      setResult({ kind: data.outcome, amount: next ? grossWin(next.stake, next.mult) : 0, key: Date.now() });
      setHist((h) => [{ v: goal ? "But" : data.outcome === "save" ? "Arrêt" : "À côté", win: goal }, ...h].slice(0, 12));
      if (goal) sfx("win"); else lose(Number(data.run.stake));
      release();
    };
  };

  const cash = async () => {
    if (lock.current || !run) return;
    lock.current = true; setBusy(true);
    const { data, error } = await serverAction<ServerState & { payout: number }>(() => db.rpc("penalty_cashout", { _run: run.id }));
    if (!alive.current) return;
    release();
    if (error) { toast.error(errorText(error)); void reload(); return; }
    sfx("cashout");
    set({ fx: { id: Date.now(), kind: "win", amount: Number(data.payout) } });
    setRun(null);
    setResult({ kind: "cash", amount: Number(data.payout), key: Date.now() });
  };

  const mult = run?.mult ?? 1;
  const bet = run?.stake ?? stake;
  const step = shotMult(type, base);
  // Les 5 prochains paliers avec le tir choisi.
  const ladder = Array.from({ length: 5 }, (_, i) => { let m = mult; for (let k = 0; k <= i; k++) m = Math.floor(m * step * 100) / 100; return m; });

  return (
    <div className="space-y-3">
      <History items={hist} />
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#070b16] text-white shadow-xl">
        <ol className="grid grid-cols-5 gap-1 p-1.5" aria-label="Gains des prochains buts">
          {ladder.map((m, i) => (
            <li key={i} className={cn("rounded-lg px-1 py-1 text-center", i === 0 ? "bg-gradient-to-b from-[#ffd65a] to-[#f2a20c] text-[#241600]" : "bg-white/[0.06]")}>
              <div className={cn("text-[10px]", i === 0 ? "font-semibold" : "text-white/55")}>But {(run?.goals ?? 0) + i + 1}</div>
              <div className="num text-[13px] font-bold">x{m.toFixed(2)}</div>
            </li>
          ))}
        </ol>

        <div className="relative aspect-[4/5] touch-manipulation select-none overflow-hidden bg-black">
          <canvas ref={canvas} className="absolute inset-0 size-full" />
          <canvas ref={effects} className="absolute inset-0 size-full" role="img" aria-label="Cage de but : touchez une cible pour tirer" onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect(), aim = aimAt((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
            if (aim !== null) void shoot(aim);
          }} />
          {unsupported && <p className="absolute inset-x-4 top-1/2 text-center text-sm">L'animation 3D n'est pas disponible sur ce navigateur. Touchez le but pour jouer.</p>}
          {run && !result && (
            <div className="pointer-events-none absolute left-2 top-2 rounded-xl bg-black/65 px-3 py-1.5">
              <div className="text-[10px] text-white/60">Gain en cours</div>
              <div className="num text-lg font-bold leading-tight text-[#ffd65a]">{fmtF(grossWin(run.stake, run.mult))}</div>
            </div>
          )}
          {result && !busy && (
            <div key={result.key} aria-live="polite" className="pointer-events-none absolute inset-x-0 top-[6%] flex flex-col items-center animate-in fade-in zoom-in-50 duration-200">
              <div className={cn("font-display text-6xl font-black italic [text-shadow:0_4px_0_rgba(0,0,0,.45),0_0_28px_rgba(0,0,0,.6)]", result.kind === "goal" || result.kind === "cash" ? "text-[#ffd65a]" : "text-white")}>
                {result.kind === "goal" ? "BUT !" : result.kind === "save" ? "ARRÊT !" : result.kind === "miss" ? "RATÉ !" : "ENCAISSÉ"}
              </div>
              {result.amount > 0 && <div className="num mt-1 rounded-full bg-black/70 px-4 py-1 text-base font-bold">{fmtF(result.amount)}</div>}
            </div>
          )}
          {busy && !play.current && <div className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-xs text-white/80">Frappe…</div>}
        </div>

        <div className="space-y-2 p-2">
          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Type de tir">
            {(Object.keys(SHOTS) as Shot[]).map((t) => (
              <button key={t} onClick={() => setType(t)} disabled={busy} aria-pressed={type === t}
                className={cn("press flex flex-col items-center gap-0.5 rounded-xl border py-2", type === t ? "border-[#2dff8a] bg-[#2dff8a]/15" : "border-white/10 bg-white/[0.04] text-white/70")}>
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={SHOTS[t].path} /></svg>
                <span className="text-xs font-semibold">{SHOTS[t].label}</span>
                <span className="num text-[11px] text-white/60">x{shotMult(t, base).toFixed(2)} par but</span>
              </button>
            ))}
          </div>
          <div className="flex gap-1.5">
            <button onClick={() => void shoot(Math.floor(Math.random() * 6))} disabled={busy}
              className={cn("press h-14 rounded-xl font-bold disabled:opacity-40", run ? "w-2/5 border border-white/15 bg-white/[0.07] text-sm" : "w-full bg-gradient-to-b from-[#35f08f] to-[#0fa956] text-base text-[#02210f]")}>
              {run ? "Tirer encore" : `Tirer pour ${fmtF(stake)}`}
            </button>
            {run && (
              <button onClick={() => void cash()} disabled={busy} className="press h-14 w-3/5 rounded-xl bg-gradient-to-b from-[#ffd65a] to-[#f2a20c] leading-tight text-[#241600] disabled:opacity-40">
                <span className="block text-xs font-semibold">Encaisser</span>
                <span className="num block text-lg font-extrabold">{fmtF(grossWin(run.stake, run.mult))}</span>
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="rounded-lg border p-3"><StakeInput compact stake={bet} setStake={setStake} disabled={!!run || busy} /></div>
      <p className="text-center text-[11px] text-muted-foreground">Touchez une cible ou « Tirer » (cible au hasard). Arrêt {Math.round(SHOTS[type].save(base) * 100)}&nbsp;% · tir à côté {Math.round(SHOTS[type].miss * 100)}&nbsp;% · RTP&nbsp;{Math.round(PENALTY_RTP * 100)}&nbsp;%.</p>
    </div>
  );
}
