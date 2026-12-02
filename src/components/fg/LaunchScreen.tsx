import { useEffect, useState, type CSSProperties } from "react";
import { Check, Sparkles } from "lucide-react";
import fox from "@/assets/hero-fox.webp";
import { games } from "@/lib/games";

const KEY = "fg-launch-loaded-v1";
const resources = [fox, ...games.slice(0, 8).map((g) => g.img)];

/** Cinematic first launch: progress reflects real image loading, never an artificial delay. */
export function LaunchScreen() {
  const [visible, setVisible] = useState(false);
  const [loaded, setLoaded] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem(KEY)) return;
    setVisible(true);
    let alive = true;
    let settled = 0;
    let completionTimer: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      settled += 1;
      if (!alive) return;
      setLoaded(settled);
      if (settled === resources.length) {
        setReady(true);
        sessionStorage.setItem(KEY, "1");
        completionTimer = setTimeout(() => setVisible(false), 320);
      }
    };
    resources.forEach((src) => {
      const image = new Image();
      image.onload = finish;
      image.onerror = finish;
      image.src = src;
    });
    return () => { alive = false; if (completionTimer) clearTimeout(completionTimer); };
  }, []);

  if (!visible) return null;
  const pct = Math.round((loaded / resources.length) * 100);
  const skip = () => { sessionStorage.setItem(KEY, "1"); setVisible(false); };

  return (
    <div className="launch-screen fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-background px-6" role="dialog" aria-label="Chargement de Free Gain">
      <div className="launch-aurora absolute inset-0" />
      {Array.from({ length: 14 }, (_, i) => <span key={i} className="launch-particle absolute rounded-full bg-primary" style={{ "--i": i, left: `${50 + Math.cos(i * 0.449) * 42}%`, top: `${50 + Math.sin(i * 0.449) * 34}%`, width: `${2 + (i % 3)}px`, height: `${2 + (i % 3)}px` } as CSSProperties} />)}
      <button onClick={skip} className="press absolute right-5 top-5 rounded-full border bg-card px-4 py-2 text-xs font-medium text-muted-foreground">Passer</button>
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
          <span className="text-xs text-muted-foreground">{ready ? "Votre univers est prêt" : `${resources.length - loaded} ressources restantes`}</span>
          <span className="num font-display text-2xl font-bold text-primary">{ready ? <Check className="size-7" /> : `${pct}%`}</span>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="bg-grad-primary h-full rounded-full transition-[width] duration-300" style={{ width: `${pct}%` }} /></div>
        <div className="mt-3 text-center text-[11px] text-muted-foreground">Chargement réel des visuels · aucune attente imposée</div>
      </div>
    </div>
  );
}
