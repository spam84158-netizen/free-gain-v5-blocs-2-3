import { useEffect, useRef, useState } from "react";
import AnimatedCloud from "@/components/AnimatedCloud";
import "@/components/AnimatedCloud.css";
import { Logo } from "./Logo";

const DURATION_MS = 7000;
const CLOUDS = [
  { top: "8%", size: 110, dur: "26s", delay: "-4s" },
  { top: "24%", size: 70, dur: "34s", delay: "-18s" },
  { top: "66%", size: 130, dur: "30s", delay: "-9s" },
  { top: "82%", size: 80, dur: "38s", delay: "-27s" },
] as const;

/**
 * Page de mise à jour : fond blanc aux couleurs de l'application, nuages qui défilent, décompte de 0 à 100 %.
 * `prepare` (sauvegarde de la connexion) tourne pendant le décompte ; `finish` (rechargement) part à 100 %.
 * Tout se passe dans l'application : personne n'est déconnecté.
 */
export function UpdateProgress({ prepare, finish }: { prepare: () => Promise<void>; finish: () => Promise<void> }) {
  const [pct, setPct] = useState(0);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const prepared = prepare().catch(() => undefined);
    const t0 = performance.now();
    let done = false;
    const id = window.setInterval(() => {
      const t = Math.min(1, (performance.now() - t0) / DURATION_MS);
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; // départ et fin plus lents
      setPct(Math.floor(eased * 100));
      if (t >= 1 && !done) {
        done = true;
        window.clearInterval(id);
        setPct(100);
        void prepared.then(() => new Promise((r) => setTimeout(r, 500))).then(() => finish());
      }
    }, 60);
    return () => window.clearInterval(id);
  }, [prepare, finish]);

  return (
    <div role="alertdialog" aria-live="polite" aria-label="Mise à jour en cours" className="fixed inset-0 z-[140] overflow-hidden text-center" style={{ background: "#ffffff", color: "#16130f" }}>
      {CLOUDS.map((c, i) => (
        <span key={i} className="fg-drift" style={{ top: c.top, "--dur": c.dur, "--delay": c.delay } as React.CSSProperties}><AnimatedCloud size={c.size} /></span>
      ))}
      <div className="relative z-10 mx-auto flex h-full max-w-sm flex-col items-center justify-center px-8">
        <Logo size={46} />
        <div className="mt-6"><AnimatedCloud size={170} /></div>
        <h1 className="mt-4 font-display text-2xl font-extrabold">Mise à jour en cours</h1>
        <p className="mt-1 text-sm" style={{ color: "#5b564d" }}>Veuillez patienter quelques instants. Votre compte reste connecté et votre solde ne change pas.</p>
        <div className="num mt-6 font-display text-5xl font-extrabold tabular-nums">{pct} %</div>
        <div className="mt-3 h-3 w-full overflow-hidden rounded-full border-2 border-edge" style={{ background: "#eceae4" }} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <div className="h-full rounded-full bg-fg-red" style={{ width: `${pct}%`, transition: "width 120ms linear" }} />
        </div>
      </div>
    </div>
  );
}
