import { useEffect, useState, type CSSProperties } from "react";
import { Check, Sparkles } from "lucide-react";

const LAST_ACTIVE_KEY = "fg-last-active-time";
const INACTIVE_THRESHOLD_MS = 2 * 60 * 1000; // 2 minutes d'absence

export function LaunchScreen() {
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const checkShouldShow = () => {
      const now = Date.now();
      const last = localStorage.getItem(LAST_ACTIVE_KEY);
      if (!last || now - Number(last) > INACTIVE_THRESHOLD_MS) {
        return true;
      }
      return false;
    };

    if (checkShouldShow()) {
      setVisible(true);
      setProgress(0);
      setReady(false);

      // Décompte fluide qui dure exactement 5 secondes (5000 ms)
      const duration = 5000;
      const intervalMs = 50;
      const step = 100 / (duration / intervalMs);

      const timer = setInterval(() => {
        setProgress((prev) => {
          const next = prev + step;
          if (next >= 100) {
            clearInterval(timer);
            setReady(true);
            setTimeout(() => {
              setVisible(false);
              localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
            }, 400);
            return 100;
          }
          return next;
        });
      }, intervalMs);

      return () => clearInterval(timer);
    } else {
      localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  if (!visible) return null;

  const pct = Math.min(100, Math.round(progress));
  const skip = () => {
    localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
    setVisible(false);
  };

  return (
    <div className="launch-screen fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-background px-6" role="dialog" aria-label="Chargement de Free Gain">
      <div className="launch-aurora absolute inset-0" />
      {Array.from({ length: 14 }, (_, i) => (
        <span key={i} className="launch-particle absolute rounded-full bg-primary" style={{ "--i": i, left: `${50 + Math.cos(i * 0.449) * 42}%`, top: `${50 + Math.sin(i * 0.449) * 34}%`, width: `${2 + (i % 3)}px`, height: `${2 + (i % 3)}px` } as CSSProperties} />
      ))}
      <button onClick={skip} className="press absolute right-5 top-5 rounded-full border bg-card px-4 py-2 text-xs font-medium text-muted-foreground">
        Passer
      </button>
      <div className="launch-logo-wrap relative flex size-36 items-center justify-center">
        <div className="launch-orbit absolute inset-0 rounded-full border border-primary/30" />
        <div className="launch-orbit absolute inset-3 rounded-full border border-amber/30" />
        <div className="bg-grad-primary glow flex size-24 items-center justify-center rounded-[2rem] font-display text-4xl font-bold shadow-card">
          FG
        </div>
        <Sparkles className="absolute -right-2 top-2 size-7 text-amber" />
      </div>
      <div className="relative mt-8 text-center">
        <div className="font-display text-2xl font-bold">FREE GAIN</div>
        <p className="mt-2 text-xs uppercase tracking-[0.28em] text-muted-foreground">Paris · Casino · Récompenses</p>
      </div>
      <div className="relative mt-12 w-full max-w-xs">
        <div className="flex items-end justify-between">
          <span className="text-xs text-muted-foreground">{ready ? "Prêt !" : "Chargement en cours…"}</span>
          <span className="num font-display text-2xl font-bold text-primary">{ready ? <Check className="size-7" /> : `${pct}%`}</span>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="bg-grad-primary h-full rounded-full transition-[width] duration-75" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-3 text-center text-[11px] text-muted-foreground">Sécurisation de la session en cours</div>
      </div>
    </div>
  );
}
