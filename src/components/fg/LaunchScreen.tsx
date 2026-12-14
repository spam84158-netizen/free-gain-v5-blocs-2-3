import { useEffect, useRef, useState } from "react";
import eagle from "@/assets/hero-fox.webp";
import { Snow, useFestive } from "./Festive";

const LAST_ACTIVE_KEY = "fg-last-active-time";
const SEEN_KEY = "fg-intro-seen";
const INACTIVE_THRESHOLD_MS = 30 * 60 * 1000;
/** Première ouverture : expérience complète. Ouvertures suivantes : transition rapide. */
const FULL_MS = 3000;
const QUICK_MS = 1100;
/** Au-delà, on affiche « connexion lente » ; à la limite dure, on entre quoi qu'il arrive. */
const SLOW_MS = 5000;
const HARD_LIMIT_MS = 9000;
const R = 47;
const CIRC = 2 * Math.PI * R;

const markActive = () => {
  try { localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now())); } catch { /* rien */ }
};

/** Attend les vraies ressources : polices, image du logo, page chargée. Ne rejette jamais. */
function waitForResources(): Promise<void> {
  const jobs: Promise<unknown>[] = [];
  if (document.fonts?.ready) jobs.push(document.fonts.ready);
  jobs.push(new Promise<void>((res) => {
    const img = new Image();
    img.onload = () => res(); img.onerror = () => res();
    img.src = eagle;
    if (img.complete) res();
  }));
  if (document.readyState !== "complete") jobs.push(new Promise<void>((res) => window.addEventListener("load", () => res(), { once: true })));
  return Promise.allSettled(jobs).then(() => undefined);
}

export function LaunchScreen() {
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [secs, setSecs] = useState(0);
  const [slow, setSlow] = useState(false);
  const festive = useFestive();
  const stopRef = useRef<() => void>(() => {});

  useEffect(() => {
    let raf = 0;
    let endTimer: ReturnType<typeof setTimeout> | undefined;
    let runId = 0;
    const stop = () => { cancelAnimationFrame(raf); if (endTimer) clearTimeout(endTimer); endTimer = undefined; runId++; };
    const leave = () => {
      stop();
      markActive();
      try { localStorage.setItem(SEEN_KEY, "1"); } catch { /* rien */ }
      setLeaving(true);
      endTimer = setTimeout(() => { setVisible(false); setLeaving(false); }, 480);
    };
    stopRef.current = leave;

    const shouldShow = () => {
      try {
        const last = localStorage.getItem(LAST_ACTIVE_KEY);
        return !last || Date.now() - Number(last) > INACTIVE_THRESHOLD_MS;
      } catch { return false; }
    };
    const run = () => {
      stop();
      const id = runId;
      let first = true;
      try { first = !localStorage.getItem(SEEN_KEY); } catch { /* rien */ }
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const minMs = reduce ? 500 : first ? FULL_MS : QUICK_MS;
      let loaded = false;
      void waitForResources().then(() => { loaded = true; });
      setProgress(0); setSlow(false); setLeaving(false); setSecs(Math.ceil(minMs / 1000)); setVisible(true);
      const t0 = performance.now();
      const tick = () => {
        if (id !== runId) return;
        const el = performance.now() - t0;
        // La barre suit le temps prévu, mais reste sous 90 % tant que les ressources ne sont pas là.
        const timeP = Math.min(1, el / minMs);
        const p = loaded ? timeP : Math.min(0.9, timeP);
        setProgress(p);
        setSecs(Math.max(0, Math.ceil((minMs - el) / 1000)));
        if (!loaded && el > SLOW_MS) setSlow(true);
        if ((loaded && el >= minMs) || el >= HARD_LIMIT_MS) { setProgress(1); endTimer = setTimeout(leave, 220); return; }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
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
  const pct = Math.round(progress * 100);
  const done = pct >= 100;

  return (
    <div className="fg-intro" data-leaving={leaving} role="status" aria-label="Chargement de Free Gain">
      <div className="fg-intro-rays" aria-hidden="true" />
      <div className="fg-intro-sweep" aria-hidden="true" />
      {festive && <Snow count={22} />}
      <button type="button" onClick={() => stopRef.current()} className="fg-intro-skip">Passer</button>
      <div className="fg-intro-stage">
        <div className="fg-intro-emblem">
          <svg className="fg-intro-ring" viewBox="0 0 100 100" aria-hidden="true">
            <defs>
              <linearGradient id="fg-intro-gold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="oklch(0.6 0.22 26)" /><stop offset="0.5" stopColor="oklch(0.75 0.17 60)" /><stop offset="1" stopColor="oklch(0.9 0.15 92)" />
              </linearGradient>
            </defs>
            <circle className="track" cx="50" cy="50" r={R} />
            <circle className="bar" cx="50" cy="50" r={R} strokeDasharray={CIRC} strokeDashoffset={CIRC * (1 - progress)} />
          </svg>
          <img src={eagle} alt="Aigle Free Gain" width={176} height={176} fetchPriority="high" />
          {!done && secs > 0 && <span className="fg-intro-count" aria-hidden="true"><span key={secs}>{secs}</span></span>}
        </div>
        <div className="fg-intro-brand">FREE<span>GAIN</span></div>
        <p className="fg-intro-tag">Jouez malin · Gagnez plus</p>
        {festive && <p className="fg-intro-xmas">Joyeux Noël et belles fêtes</p>}
        <div className="fg-intro-status">
          <div className="fg-intro-status-row">
            <span>{done ? "C'est prêt" : slow ? "Connexion lente, encore un instant…" : "Préparation de votre espace…"}</span>
            <span className="num font-bold">{pct}%</span>
          </div>
          <div className="fg-intro-bar"><div style={{ width: `${pct}%` }} /></div>
        </div>
      </div>
    </div>
  );
}
