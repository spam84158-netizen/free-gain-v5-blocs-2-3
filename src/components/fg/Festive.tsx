import { useEffect, useState, type CSSProperties } from "react";

/** Période des fêtes : du 1er décembre au 6 janvier. En dehors, aucun décor n'est affiché. */
export function isFestiveSeason(d: Date = new Date()) {
  const m = d.getMonth();
  return m === 11 || (m === 0 && d.getDate() <= 6);
}

const BULBS = ["var(--fg-red)", "var(--fg-yellow)", "var(--fg-green)", "var(--sky)"];

/** Flocons légers, placés de façon fixe (même rendu à chaque affichage, aucun calcul en continu). */
export function Snow({ count = 16 }: { count?: number }) {
  return (
    <div className="xm-snow" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const size = 3 + (i % 4);
        const style = {
          left: `${(i * 61) % 100}%`,
          width: size,
          height: size,
          opacity: 0.35 + (i % 5) * 0.12,
          animationDuration: `${9 + (i % 7) * 1.7}s`,
          animationDelay: `${-((i * 1.3) % 12)}s`,
          "--dx": `${((i % 5) - 2) * 14}px`,
        } as CSSProperties;
        return <span key={i} className="xm-flake" style={style} />;
      })}
    </div>
  );
}

/** Guirlande lumineuse sous l'en-tête. */
export function Garland({ count = 14 }: { count?: number }) {
  return (
    <div className="xm-garland" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="xm-bulb" style={{ "--c": BULBS[i % BULBS.length], animationDelay: `${(i % 4) * 0.35}s` } as CSSProperties} />
      ))}
    </div>
  );
}

/** Vrai uniquement dans le navigateur, pendant les fêtes. */
export function useFestive() {
  const [on, setOn] = useState(false);
  useEffect(() => { setOn(isFestiveSeason()); }, []);
  return on;
}

/** Neige sur toute l'application pendant les fêtes (ne bloque jamais les touches). */
export function Festive() {
  const on = useFestive();
  return on ? <Snow /> : null;
}
