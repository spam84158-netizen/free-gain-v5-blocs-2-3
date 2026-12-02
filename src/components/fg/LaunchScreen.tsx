import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Check, Sparkles } from "lucide-react";

const LAST_ACTIVE_KEY = "fg-last-active-time";
const INACTIVE_THRESHOLD_MS = 2 * 60 * 1000;
const DURATION_MS = 5000;

const markActive = () => {
  try { localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now())); } catch { /* rien */ }
};

export function LaunchScreen() {
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const stopRef = useRef<() => void>(() => {});

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    let endTimer: ReturnType<typeof setTimeout> | undefined;
    const stop = () => {
      if (timer) clearInterval(timer);
      if (endTimer) clearTimeout(endTimer);
      timer = undefined; endTimer = undefined;
    };
    stopRef.current = () => { stop(); setVisible(false); markActive(); };

    const shouldShow = () => {
      try {
        const last = localStorage.getItem(LAST_ACTIVE_KEY);
        return !last || Date.now() - Number(last) > INACTIVE_THRESHOLD_MS;
      } catch { return false; }
    };
    const run = () => {
      stop();
      setProgress(0); setReady(false); setVisible(true);
      const t0 = Date.now();
      timer = setInterval(() => {
        const p = Math.min(100, ((Date.now() - t0) / DURATION_MS) * 100);
        setProgress(p);
        if (p >= 100) {
          if (timer) clearInterval(timer);
          timer = undefined;
          setReady(true);
          endTimer = setTimeout(() => { setVisible(false); markActive(); }, 400);
        }
      }, 50);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") markActive();
      else if (shouldShow()) run();
    };

    if (shouldShow()) run(); else markActive();
    const beat = setInterval(() => { if (document.visibilityState === "visible") markActive(); }, 15000);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", markActive);
    return () => {
      stop();
      clearInterval(beat);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", markActive);
    };
  }, []);

  if (!visible) return null;
  const pct = Math.min(100, Math.round(progress));

  return (
    <div className="launch-screen fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-background px-6" role="status" aria-label="Chargement de Free Gain">
      <div className="launch-aurora absolute inset-0" />
      {Array.from({ length: 14 }, (_, i) => (
        <span key={i} className="launch-particle absolute rounded-full bg-primary" style={{ "--i": i, left: `${50 + Math.cos(i * 0.449) * 42}%`, top: `${50 + Math.sin(i * 0.449) * 34}%`, width: `${2 + (i % 3)}px`, height: `${2 + (i % 3)}px` } as CSSProperties} />
      ))}
      <button onClick={() => stopRef.current()} className="press absolute right-5 top-5 rounded-full border bg-card px-4 py-2 text-xs font-medium text-muted-foreground">
        Passer
      </button>
      <div className="launch-logo-wrap relative flex size-36 items-center justify-center">
        <div className="launch-orbit absolute inset-0 rounded-full border border-primary/30" />
        <div className="launch-orbit absolute inset-3 rounded-full border border-amber/30" />
        <div className="bg-grad-primary glow flex size-24 items-center justify-center rounded-[2rem] font-display text-4xl font-bold shadow-card">FG</div>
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
