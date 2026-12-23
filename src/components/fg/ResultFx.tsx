import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { useSettings } from "@/lib/settings";
import { fmtF } from "@/lib/format";

// Dernier résultat déjà montré : gardé même quand la page change et recrée ce composant.
let lastShown = 0;

/** Full-screen win / loss animation, triggered by store.fx. */
export function ResultFx() {
  const { fx } = useStore();
  const { animations } = useSettings();
  const [cur, setCur] = useState<typeof fx>(null);
  useEffect(() => {
    if (!fx || fx.id === lastShown || Date.now() - fx.id > 3000 || (fx.kind === "win" && !animations.win) || (fx.kind === "loss" && !animations.loss)) return;
    lastShown = fx.id;
    setCur(fx);
    const t = setTimeout(() => setCur(null), fx.kind === "win" ? 1800 : 1200);
    return () => clearTimeout(t);
  }, [fx?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!cur) return null;
  const win = cur.kind === "win";
  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center" data-testid={win ? "fx-win" : "fx-loss"}>
      {win ? (
        <>
          <div className="absolute inset-0 animate-[fxflash_1.8s_ease-out_forwards] bg-[radial-gradient(circle,color-mix(in_oklab,var(--color-gain)_35%,transparent),transparent_65%)]" />
          {Array.from({ length: 18 }, (_, i) => (
            <span key={i} className="absolute size-3 rounded-full border-2 border-edge bg-fg-yellow" style={{ animation: `fxburst 1.4s ease-out forwards`, ["--a" as string]: `${i * 20}deg` }} />
          ))}
          <div className="relative animate-[fxpop_1.8s_cubic-bezier(.2,1.4,.4,1)_forwards] ink-card mx-4 max-w-[calc(100%-2rem)] bg-fg-yellow px-6 py-5 text-center text-ink">
            <div className="eyebrow text-foreground">Gagné</div>
            <div className="num mt-2 break-words text-4xl font-bold text-foreground">+{fmtF(cur.amount)}</div>
          </div>
        </>
      ) : (
        <div className="relative animate-[fxshake_1.2s_ease-out_forwards] ink-card mx-4 max-w-[calc(100%-2rem)] bg-cream px-6 py-4 text-center text-ink">
          <div className="eyebrow text-loss">Perdu</div>
          <div className="num mt-2 break-words text-2xl font-bold text-loss">−{fmtF(cur.amount)}</div>
        </div>
      )}
    </div>
  );
}
