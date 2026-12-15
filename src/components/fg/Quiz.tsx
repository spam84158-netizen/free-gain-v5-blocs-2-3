import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Brain, Check, X, Timer, Trophy } from "lucide-react";
import { useStore } from "@/lib/store";
import { sfx } from "@/lib/sfx";
import { useAuth } from "@/lib/auth";
import { fmtF } from "@/lib/format";
import { cn } from "@/lib/utils";
import { QUIZ_MAX_PAYOUT, QUIZ_MAX_STAKE, QUIZ_MIN_STAKE, QUIZ_QUESTIONS, QUIZ_SECONDS } from "@/lib/rules";
import { getPersonalizedQuestions, quizOdd, shuffleAnswers, type Question } from "@/lib/quiz-questions";
import { StakeInput } from "@/components/games/StakePanel";

type Phase = "idle" | "play" | "reveal" | "end";
const REVEAL_MS = 600;

/**
 * Quiz foot payant : mise d'au moins 300 F, 5 questions de 10 s.
 * Chaque bonne réponse multiplie le gain par la côte de la question ; une mauvaise réponse
 * ou un temps écoulé fait perdre la mise. On peut encaisser après chaque bonne réponse.
 */
export function Quiz() {
  const { balance, debit, credit, lose } = useStore();
  const { session } = useAuth();
  const [stake, setStake] = useState(QUIZ_MIN_STAKE);
  const [qs, setQs] = useState<Question[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [step, setStep] = useState(0);
  const [pot, setPot] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [ms, setMs] = useState(QUIZ_SECONDS * 1000);
  const [end, setEnd] = useState<{ win: boolean; amount: number; good: number; stake: number } | null>(null);

  // Refs : le chronomètre et les temporisations lisent toujours la valeur à jour.
  const phaseRef = useRef<Phase>("idle");
  const stepRef = useRef(0);
  const potRef = useRef(0);
  const goodRef = useRef(0);
  const stakeRef = useRef(0);
  const deadline = useRef(0);
  const qsRef = useRef<Question[]>([]);
  const plays = useRef(0);
  const lastTick = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const go = (p: Phase) => { phaseRef.current = p; setPhase(p); };
  const later = (fn: () => void, d: number) => { timers.current.push(setTimeout(fn, d)); };
  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);

  const finish = (win: boolean, amount: number) => {
    go("end");
    const s = stakeRef.current;
    setEnd({ win, amount, good: goodRef.current, stake: s });
    sfx("end");
    if (win && amount > 0) { credit(amount, "Quiz foot", "win"); toast.success(`Quiz : ${fmtF(amount)} crédités`); }
    else { lose(s); toast.error("Quiz perdu"); }
  };

  const startQuestion = (i: number) => {
    stepRef.current = i; setStep(i); setPick(null);
    deadline.current = Date.now() + QUIZ_SECONDS * 1000;
    setMs(QUIZ_SECONDS * 1000);
    go("play");
  };

  // Chronomètre fluide (100 ms) : la barre descend en continu.
  useEffect(() => {
    if (phase !== "play") return;
    const t = setInterval(() => {
      const left = Math.max(0, deadline.current - Date.now());
      setMs(left);
      if (left > 0 && left <= 3000 && Math.ceil(left / 1000) !== lastTick.current) { lastTick.current = Math.ceil(left / 1000); sfx("tick"); }
      if (left <= 0) { clearInterval(t); answer(-1); }
    }, 100);
    return () => clearInterval(t);
  }, [phase, step]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = () => {
    const s = Math.floor(stake);
    if (!Number.isFinite(s) || s < QUIZ_MIN_STAKE) { toast.error(`Mise minimum ${fmtF(QUIZ_MIN_STAKE)}`); return; }
    if (s > QUIZ_MAX_STAKE) { toast.error(`Mise maximum ${fmtF(QUIZ_MAX_STAKE)}`); return; }
    if (!debit(s, "Quiz foot · mise", "game")) { toast.error("Solde insuffisant : déposez d'abord."); return; }
    const uid = session?.user.id ?? "anon";
    const list = getPersonalizedQuestions(uid, QUIZ_QUESTIONS, String(Date.now() + plays.current++)).map(shuffleAnswers);
    qsRef.current = list; setQs(list);
    stakeRef.current = s; potRef.current = s; goodRef.current = 0;
    setPot(s); setEnd(null);
    startQuestion(0);
  };

  /** k = index de la réponse choisie, -1 = temps écoulé. */
  const answer = (k: number) => {
    if (phaseRef.current !== "play") return;
    go("reveal"); setPick(k);
    const q = qsRef.current[stepRef.current]!;
    const good = k === q.ok;
    sfx(good ? "correct" : "wrong");
    later(() => {
      if (!good) { finish(false, 0); return; }
      goodRef.current += 1;
      const next = Math.min(QUIZ_MAX_PAYOUT, Math.floor(potRef.current * quizOdd(q)));
      potRef.current = next; setPot(next);
      if (stepRef.current + 1 >= qsRef.current.length || next >= QUIZ_MAX_PAYOUT) finish(true, next);
      else startQuestion(stepRef.current + 1);
    }, REVEAL_MS);
  };

  const cashOut = () => { if (phaseRef.current === "play" && goodRef.current > 0) { goStopTimers(); finish(true, potRef.current); } };
  const goStopTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };

  const q = qs[step];
  const odd = q ? quizOdd(q) : 1;
  const pct = (ms / (QUIZ_SECONDS * 1000)) * 100;
  const secs = Math.ceil(ms / 1000);
  const next = Math.min(QUIZ_MAX_PAYOUT, Math.floor(pot * odd));

  return (
    <section className="ink-card overflow-hidden">
      <header className="flex items-center gap-3 border-b-2 border-edge bg-fg-yellow px-4 py-3 text-ink">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-card text-foreground"><Brain className="size-4" strokeWidth={2.2} /></span>
        <div className="min-w-0 flex-1">
          <div className="font-display text-[17px] font-extrabold leading-tight">Quiz foot</div>
          <div className="text-[11px] font-semibold opacity-75">{QUIZ_QUESTIONS} questions · {QUIZ_SECONDS} s chacune</div>
        </div>
        <span className="num shrink-0 rounded-full border-2 border-edge bg-card px-2.5 py-1 text-[11px] font-bold">dès {fmtF(QUIZ_MIN_STAKE)}</span>
      </header>

      <div className="p-4">
        {phase === "idle" && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Chaque bonne réponse multiplie votre gain par la côte de la question. Une erreur ou un temps écoulé fait perdre la mise. Vous pouvez encaisser après chaque bonne réponse.</p>
            <StakeInput stake={stake} setStake={setStake} />
            <p className="text-[11px] text-muted-foreground">Mise de {fmtF(QUIZ_MIN_STAKE)} à {fmtF(QUIZ_MAX_STAKE)} · gain maximum {fmtF(QUIZ_MAX_PAYOUT)} · le résultat dépend de vos réponses, aucun gain n'est garanti.</p>
            <button onClick={start} disabled={balance < QUIZ_MIN_STAKE} className="ink-btn w-full bg-fg-red text-white">
              {balance < QUIZ_MIN_STAKE ? `Solde insuffisant (min. ${fmtF(QUIZ_MIN_STAKE)})` : `Jouer pour ${fmtF(stake)}`}
            </button>
          </div>
        )}

        {(phase === "play" || phase === "reveal") && q && (
          <>
            <div className="mb-2 flex items-center justify-between gap-2 text-xs">
              <span className="eyebrow">Question {step + 1}/{qs.length}</span>
              <span className="num rounded-full border-2 border-edge bg-fg-amber px-2 py-0.5 font-bold text-ink">Côte ×{odd.toFixed(2)}</span>
              <div className={cn("num flex items-center gap-1 font-bold", secs <= 3 ? "text-loss" : secs <= 5 ? "text-amber" : "text-gain")}><Timer className="size-3.5" />{secs}s</div>
            </div>
            <div className="mb-3 h-2.5 overflow-hidden rounded-full border-2 border-edge bg-muted">
              <div className={cn("h-full rounded-full transition-[width] duration-100", secs <= 3 ? "bg-fg-red" : secs <= 5 ? "bg-fg-amber" : "bg-fg-green")} style={{ width: `${pct}%` }} />
            </div>
            <div className="mb-3 grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-2xl border-2 border-edge bg-muted p-2.5"><div className="eyebrow text-[9px]">Gain actuel</div><div className="num text-sm font-bold">{fmtF(pot)}</div></div>
              <div className="rounded-2xl border-2 border-edge bg-fg-green/20 p-2.5"><div className="eyebrow text-[9px]">Si bonne réponse</div><div className="num text-sm font-bold text-gain">{fmtF(next)}</div></div>
            </div>
            <div className="mb-4 font-display text-[17px] font-bold leading-snug">{q.q}</div>
            <div className="space-y-2">
              {q.a.map((a, k) => (
                <button key={a} onClick={() => answer(k)} disabled={phase !== "play"}
                  className={cn("press flex min-h-12 w-full items-center justify-between rounded-2xl border-2 border-edge px-3.5 text-left text-sm font-semibold shadow-[0_3px_0_var(--edge-shadow)] transition-colors",
                    phase === "play" && "bg-card hover:bg-muted",
                    phase === "reveal" && k === q.ok && "bg-fg-green text-ink",
                    phase === "reveal" && pick === k && k !== q.ok && "bg-fg-red text-white")}>
                  {a}
                  {phase === "reveal" && k === q.ok && <Check className="size-4 shrink-0" />}
                  {phase === "reveal" && pick === k && k !== q.ok && <X className="size-4 shrink-0" />}
                </button>
              ))}
            </div>
            {phase === "reveal" && pick === -1 && <p className="mt-2 text-center text-xs font-bold text-loss">Temps écoulé</p>}
            {phase === "play" && goodRef.current > 0 && (
              <button onClick={cashOut} className="ink-btn mt-3 w-full bg-fg-green text-ink">Encaisser {fmtF(pot)}</button>
            )}
          </>
        )}

        {phase === "end" && end && (
          <div className="space-y-3 py-3 text-center">
            <span className={cn("mx-auto flex size-16 items-center justify-center rounded-full border-2 border-edge", end.win ? "bg-fg-yellow text-ink" : "bg-muted text-muted-foreground")} style={{ boxShadow: "0 4px 0 var(--edge-shadow)" }}>
              <Trophy className="size-8" strokeWidth={2.2} />
            </span>
            <div className="font-display text-lg font-extrabold">{end.win ? `Bravo ! ${fmtF(end.amount)} crédités` : `Perdu : ${fmtF(end.stake)} de mise`}</div>
            <div className="num text-xs text-muted-foreground">{end.good}/{qs.length} bonnes réponses</div>
            <button onClick={() => { go("idle"); setEnd(null); }} className="ink-btn w-full bg-fg-red text-white">Rejouer</button>
          </div>
        )}
      </div>
    </section>
  );
}
