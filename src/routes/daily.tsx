import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Gift, Brain, Check, X, Timer, Trophy, Flame } from "lucide-react";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { fmtF } from "@/lib/format";
import { DAILY_PRIZES, QUIZ_REWARD } from "@/lib/rules";
import { cn } from "@/lib/utils";
import { getPersonalizedQuestions, type Question } from "@/lib/quiz-questions";

export const Route = createFileRoute("/daily")({
  head: () => ({ meta: [
    { title: "Gains du jour — Free Gain" },
    { name: "description", content: "Roue gratuite quotidienne et quiz foot pour gagner des bonus chaque jour." },
    { property: "og:title", content: "Gains du jour — Free Gain" },
    { property: "og:description", content: "Une roue gratuite et un quiz chaque jour." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Daily,
});

/** Plafond quotidien de gains par quiz (5 000 F) */
const QUIZ_DAILY_CAP = 5000;
/** Durée de chaque question en secondes */
const QUESTION_TIMER = 10;
/** Nombre de questions par session */
const QUESTIONS_PER_SESSION = 5;

function Daily() {
  const { lastSpin, lastQuiz, lastQuizEarned, set, addBonus, spins } = useStore() as ReturnType<typeof useStore> & { lastQuizEarned?: number };
  const { session } = useAuth();
  const [today, setToday] = useState("");
  useEffect(() => setToday(new Date().toDateString()), []);

  // ── Roue ──────────────────────────────────────────────────────────────────
  const [rot, setRot] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const spun = today !== "" && lastSpin === today;
  const canSpin = !spun || spins > 0;
  const seg = 360 / DAILY_PRIZES.length;

  const spin = () => {
    if (!canSpin || spinning || today === "") return;
    const useExtra = spun;
    const i = Math.floor(Math.random() * DAILY_PRIZES.length);
    setSpinning(true);
    setRot((r) => r + 360 * 5 + (360 - i * seg - seg / 2) - (r % 360));
    setTimeout(() => {
      const p = DAILY_PRIZES[i]!;
      addBonus(p, "Roue du jour");
      set(useExtra ? { spins: Math.max(0, spins - 1) } : { lastSpin: today });
      setSpinning(false);
      toast.success(`🎁 Vous gagnez ${fmtF(p)} de bonus`);
    }, 3200);
  };

  // ── Quiz ──────────────────────────────────────────────────────────────────
  const [questions, setQuestions] = useState<Question[]>([]);
  const [step, setStep] = useState(0);
  const [score, setScore] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(QUESTION_TIMER);
  const [timerActive, setTimerActive] = useState(false);
  const [quizStarted, setQuizStarted] = useState(false);
  const [quizFinished, setQuizFinished] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const expiredRef = useRef(false);

  const quizDone = today !== "" && lastQuiz === today;
  // Gains déjà obtenus aujourd'hui
  const earnedToday = typeof lastQuizEarned === "number" && (lastQuiz === today) ? lastQuizEarned : 0;
  const capReached = earnedToday >= QUIZ_DAILY_CAP;

  // Chargement des questions personnalisées
  useEffect(() => {
    if (!today) return;
    const uid = session?.user.id ?? "anonymous-" + (typeof window !== "undefined" ? (localStorage.getItem("fg-anon") ?? (() => { const id = Math.random().toString(36).slice(2); localStorage.setItem("fg-anon", id); return id; })()) : "x");
    setQuestions(getPersonalizedQuestions(uid, QUESTIONS_PER_SESSION));
  }, [today, session]);

  // Chronomètre côté client avec invalidation
  useEffect(() => {
    if (!timerActive || quizFinished) return;
    if (timeLeft <= 0) {
      // Question expirée
      expiredRef.current = true;
      setTimerActive(false);
      setPick(-1); // -1 = expiré (aucune réponse correcte)
      timerRef.current = setTimeout(() => advance(false), 800);
      return;
    }
    const t = setTimeout(() => setTimeLeft((x) => x - 1), 1000);
    return () => clearTimeout(t);
  }, [timerActive, timeLeft, quizFinished]); // eslint-disable-line react-hooks/exhaustive-deps

  const startQuiz = () => {
    setQuizStarted(true);
    setStep(0);
    setScore(0);
    setTimeLeft(QUESTION_TIMER);
    setTimerActive(true);
    expiredRef.current = false;
  };

  const advance = (wasCorrect: boolean) => {
    const ns = score + (wasCorrect ? 1 : 0);
    setScore(ns);
    const nextStep = step + 1;
    if (nextStep < questions.length) {
      setStep(nextStep);
      setPick(null);
      setTimeLeft(QUESTION_TIMER);
      setTimerActive(true);
      expiredRef.current = false;
    } else {
      // Quiz terminé
      setTimerActive(false);
      setQuizFinished(true);
      const rawReward = ns * QUIZ_REWARD;
      const remaining = Math.max(0, QUIZ_DAILY_CAP - earnedToday);
      const finalReward = Math.min(rawReward, remaining);
      set({ lastQuiz: today, lastQuizEarned: earnedToday + finalReward });
      if (finalReward > 0) addBonus(finalReward, "Quiz du jour");
      const capMsg = finalReward < rawReward ? ` (plafond atteint)` : "";
      toast.success(`${ns}/${questions.length} bonnes réponses · ${fmtF(finalReward)}${capMsg}`);
    }
  };

  const answer = (k: number) => {
    if (pick !== null || !timerActive) return;
    setTimerActive(false);
    if (timerRef.current) clearTimeout(timerRef.current);
    expiredRef.current = false;
    setPick(k);
    const q = questions[step]!;
    const good = k === q.ok;
    timerRef.current = setTimeout(() => advance(good), 700);
  };

  const q = questions[step];
  const timerPct = (timeLeft / QUESTION_TIMER) * 100;
  const timerColor = timeLeft > 5 ? "bg-gain" : timeLeft > 2 ? "bg-amber" : "bg-loss";

  return (
    <div className="space-y-3 p-3">
      <h1 className="font-display px-1 pt-1 text-2xl font-semibold">Gains du jour</h1>
      <p className="px-1 text-sm text-muted-foreground">Revenez chaque jour : une roue gratuite et un quiz, crédités en bonus.</p>

      {/* ── Roue gratuite ── */}
      <section className="crossmarks rounded-lg border bg-card p-4">
        <div className="mb-3 flex items-center gap-2">
          <Gift className="size-4 text-primary" />
          <span className="font-semibold">Roue gratuite</span>
          <span className="ml-auto text-xs text-muted-foreground">1 gratuit / jour · {spins} bonus</span>
        </div>
        <div className="relative mx-auto size-56">
          <div className="absolute left-1/2 top-0 z-10 -translate-x-1/2 border-x-8 border-t-[14px] border-x-transparent border-t-foreground drop-shadow" />
          <div
            className="size-full rounded-full border-[6px] border-elevated shadow-card"
            style={{
              transform: `rotate(${rot}deg)`,
              transition: "transform 3s cubic-bezier(0.23,1,0.32,1)",
              background: `conic-gradient(${DAILY_PRIZES.map((_, i) => `${["var(--primary)", "var(--violet)", "var(--amber)", "var(--sky)", "var(--flame)", "var(--gain)"][i % 6]} ${i * seg}deg ${(i + 1) * seg}deg`).join(",")})`,
            }}
          >
            {DAILY_PRIZES.map((p, i) => (
              <span
                key={i}
                className="num absolute left-1/2 top-1/2 text-[12px] font-black text-background"
                style={{ transform: `rotate(${i * seg + seg / 2}deg) translateY(-90px) translateX(-50%)`, transformOrigin: "0 0" }}
              >
                {p}
              </span>
            ))}
          </div>
        </div>
        <p className="mt-3 text-center text-[11px] text-muted-foreground">+1 tour bonus à chaque dépôt de 2 000 F ou plus.</p>
        <button
          onClick={spin}
          disabled={!canSpin || spinning}
          className="press shine bg-grad-primary mt-3 h-12 w-full rounded-xl font-bold disabled:opacity-40"
        >
          {spinning ? "La roue tourne…" : !spun ? "Tourner gratuitement" : spins > 0 ? `Utiliser un tour bonus (${spins})` : "Revenez demain"}
        </button>
      </section>

      {/* ── Quiz foot ── */}
      <section className="rounded-lg border bg-card p-4">
        <div className="mb-3 flex items-center gap-2">
          <Brain className="size-4 text-amber" />
          <span className="font-semibold">Quiz foot</span>
          <span className="num ml-auto text-xs text-muted-foreground">{fmtF(QUIZ_REWARD)} / bonne réponse</span>
        </div>

        {/* Plafond journalier */}
        {!quizDone && !quizFinished && (
          <div className="mb-3 flex items-center gap-2 rounded-lg border bg-amber/10 px-3 py-2 text-xs">
            <Flame className="size-3.5 text-amber shrink-0" />
            <span className="text-muted-foreground">Plafond journalier : {fmtF(QUIZ_DAILY_CAP)}. Déjà reçu : <span className="num font-semibold text-foreground">{fmtF(earnedToday)}</span></span>
          </div>
        )}

        {quizDone || quizFinished ? (
          <div className="space-y-3 py-4 text-center">
            <Trophy className="mx-auto size-10 text-amber" />
            <div className="text-sm font-semibold">Quiz terminé pour aujourd'hui !</div>
            <div className="text-xs text-muted-foreground">Score : {score}/{questions.length} · Gains : {fmtF(earnedToday)}</div>
            <div className="text-xs text-muted-foreground">Revenez demain pour de nouvelles questions personnalisées.</div>
          </div>
        ) : capReached ? (
          <div className="py-4 text-center text-sm text-muted-foreground">
            Plafond de {fmtF(QUIZ_DAILY_CAP)} atteint pour aujourd'hui. À demain !
          </div>
        ) : !quizStarted ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">{QUESTIONS_PER_SESSION} questions · 10 secondes par question · Questions différentes chaque jour</p>
            <button
              onClick={startQuiz}
              disabled={questions.length === 0}
              className="press shine bg-grad-primary h-12 w-full rounded-xl font-bold disabled:opacity-40"
            >
              {questions.length === 0 ? "Chargement…" : "Commencer le quiz"}
            </button>
          </div>
        ) : q ? (
          <>
            {/* Header progression */}
            <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
              <span className="eyebrow">Question {step + 1}/{questions.length}</span>
              <div className={cn("num flex items-center gap-1 font-semibold", timeLeft <= 2 ? "text-loss" : timeLeft <= 5 ? "text-amber" : "text-gain")}>
                <Timer className="size-3" />{timeLeft}s
              </div>
            </div>

            {/* Barre chrono */}
            <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className={cn("h-full rounded-full transition-all duration-1000", timerColor)}
                style={{ width: `${timerPct}%` }}
              />
            </div>

            <div className="mb-4 font-medium leading-snug">{q.q}</div>

            <div className="space-y-2">
              {q.a.map((a, k) => (
                <button
                  key={a}
                  onClick={() => answer(k)}
                  disabled={pick !== null}
                  className={cn(
                    "press flex h-11 w-full items-center justify-between rounded-md border px-3 text-sm transition-colors",
                    pick === null && "hover:border-primary/50",
                    pick !== null && k === q.ok && "border-gain bg-gain/10 text-gain",
                    pick === k && k !== q.ok && "border-loss bg-loss/10 text-loss",
                    pick === -1 && "opacity-60", // expiré
                  )}
                >
                  {a}
                  {pick !== null && k === q.ok && <Check className="size-4" />}
                  {pick === k && k !== q.ok && <X className="size-4" />}
                </button>
              ))}
            </div>

            {pick === -1 && (
              <p className="mt-2 text-center text-xs text-loss">⏱ Temps écoulé — question invalidée</p>
            )}
          </>
        ) : null}
      </section>
    </div>
  );
}
