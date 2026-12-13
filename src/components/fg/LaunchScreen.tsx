import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Check } from "lucide-react";
import eagle from "@/assets/hero-fox.webp";

const LAST_ACTIVE_KEY = "fg-last-active-time";
const INACTIVE_THRESHOLD_MS = 30 * 60 * 1000;
const DURATION_MS = 900;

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
    <div className="fg-launch fixed inset-0 z-[100] flex items-center justify-center px-5" role="status" aria-label="Chargement de Free Gain">
      <button onClick={() => stopRef.current()} className="press absolute right-5 top-5 min-h-11 rounded-xl border bg-card px-4 text-sm">Passer</button>
      <div className="fg-launch-panel">
        <img src={eagle} alt="Aigle Free Gain" width={120} height={120} fetchPriority="high" />
        <div className="fg-launch-brand">FREE<span>GAIN</span></div>
        <p className="mt-3 text-sm text-muted-foreground">Joyeux Noël</p>
        <p className="mt-1 text-xs text-muted-foreground">Free Gain vous souhaite de belles fêtes</p>
        <div className="mt-8 flex items-center justify-between gap-4 text-sm">
          <span>{ready ? "Prêt !" : "Chargement en cours…"}</span>
          <span className="num font-semibold text-primary">{ready ? <Check className="size-5" /> : `${pct}%`}</span>
        </div>
        <div className="fg-launch-progress mt-3"><div style={{ width: `${pct}%` }} /></div>
      </div>
    </div>
  );
}
