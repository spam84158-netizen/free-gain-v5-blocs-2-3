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
      if (left > 0 && left <= 3000 && Math.ceil(left / 1000) !== lastTick.current) { lastTick.current = Math.ceil(left / 1000); sfx("quiz_tick"); }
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
    sfx(good ? "quiz_correct" : "quiz_wrong");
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
    <section className="rounded-lg border bg-card p-4">
      <div className="mb-3 flex items-center gap-2">
        <Brain className="size-4 text-amber" />
        <span className="font-semibold">Quiz foot</span>
        <span className="num ml-auto text-xs text-muted-foreground">Mise dès {fmtF(QUIZ_MIN_STAKE)}</span>
      </div>

      {phase === "idle" && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">{QUIZ_QUESTIONS} questions, {QUIZ_SECONDS} secondes chacune. Chaque bonne réponse multiplie votre gain par la côte de la question. Une erreur ou un temps écoulé fait perdre la mise. Vous pouvez encaisser après chaque bonne réponse.</p>
          <StakeInput stake={stake} setStake={setStake} />
          <p className="text-[11px] text-muted-foreground">Mise de {fmtF(QUIZ_MIN_STAKE)} à {fmtF(QUIZ_MAX_STAKE)} · gain maximum {fmtF(QUIZ_MAX_PAYOUT)} · le résultat dépend de vos réponses, aucun gain n'est garanti.</p>
          <button onClick={start} disabled={balance < QUIZ_MIN_STAKE} className="press shine bg-grad-primary h-12 w-full rounded-xl font-bold disabled:opacity-40">
            {balance < QUIZ_MIN_STAKE ? `Solde insuffisant (min. ${fmtF(QUIZ_MIN_STAKE)})` : `Jouer pour ${fmtF(stake)}`}
          </button>
        </div>
      )}

      {(phase === "play" || phase === "reveal") && q && (
        <>
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="eyebrow">Question {step + 1}/{qs.length}</span>
            <span className="num rounded-full border border-amber/40 bg-amber/10 px-2 py-0.5 font-semibold text-amber">Côte ×{odd.toFixed(2)}</span>
            <div className={cn("num flex items-center gap-1 font-semibold", secs <= 3 ? "text-loss" : secs <= 5 ? "text-amber" : "text-gain")}><Timer className="size-3" />{secs}s</div>
          </div>
          <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className={cn("h-full rounded-full", secs <= 3 ? "bg-loss" : secs <= 5 ? "bg-amber" : "bg-gain")} style={{ width: `${pct}%` }} /></div>
          <div className="mb-3 grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-lg bg-elevated p-2"><div className="eyebrow text-[9px]">Gain actuel</div><div className="num font-semibold">{fmtF(pot)}</div></div>
            <div className="rounded-lg bg-elevated p-2"><div className="eyebrow text-[9px]">Si bonne réponse</div><div className="num font-semibold text-gain">{fmtF(next)}</div></div>
          </div>
          <div className="mb-4 font-medium leading-snug">{q.q}</div>
          <div className="space-y-2">
            {q.a.map((a, k) => (
              <button key={a} onClick={() => answer(k)} disabled={phase !== "play"}
                className={cn("press flex h-11 w-full items-center justify-between rounded-md border px-3 text-sm transition-colors",
                  phase === "play" && "hover:border-primary/50",
                  phase === "reveal" && k === q.ok && "border-gain bg-gain/10 text-gain",
                  phase === "reveal" && pick === k && k !== q.ok && "border-loss bg-loss/10 text-loss")}>
                {a}
                {phase === "reveal" && k === q.ok && <Check className="size-4" />}
                {phase === "reveal" && pick === k && k !== q.ok && <X className="size-4" />}
              </button>
            ))}
          </div>
          {phase === "reveal" && pick === -1 && <p className="mt-2 text-center text-xs text-loss">Temps écoulé</p>}
          {phase === "play" && goodRef.current > 0 && (
            <button onClick={cashOut} className="press mt-3 h-11 w-full rounded-lg border border-gain/50 bg-gain/10 text-sm font-semibold text-gain">Encaisser {fmtF(pot)}</button>
          )}
        </>
      )}

      {phase === "end" && end && (
        <div className="space-y-3 py-3 text-center">
          <Trophy className={cn("mx-auto size-10", end.win ? "text-amber" : "text-muted-foreground")} />
          <div className="text-sm font-semibold">{end.win ? `Bravo ! ${fmtF(end.amount)} crédités` : `Perdu : ${fmtF(end.stake)} de mise`}</div>
          <div className="text-xs text-muted-foreground">{end.good}/{qs.length} bonnes réponses</div>
          <button onClick={() => { go("idle"); setEnd(null); }} className="press bg-grad-primary h-11 w-full rounded-xl font-bold">Rejouer</button>
        </div>
      )}
    </section>
  );
}
