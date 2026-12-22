// Décor de la page de connexion : intro où le logo se dessine (plan de construction), puis éclairs.
import { useEffect, useRef } from "react";

const INTRO_MS = 6300;

// Contours de l'aigle (repère 512 × 512, celui de logo.webp) : bonnet, bord, tête, yeux, bec.
const PATHS = [
  "M108 100 L170 42 L270 22 L352 46 L455 185 L490 212 L468 260 L432 232 L404 165",
  "M70 128 L132 90 L300 86 L404 140 L400 172 L280 150 L140 160 L68 172 Z",
  "M75 172 L48 300 L40 500", "M410 172 L468 320 L506 490",
  "M215 192 L240 180 L268 192 L282 250 L252 300 L238 345 L222 290 L208 232 Z",
  "M155 268 L215 262", "M276 272 L338 262",
  "M144 209 a17 17 0 1 0 34 0 a17 17 0 1 0 -34 0", "M314 209 a17 17 0 1 0 34 0 a17 17 0 1 0 -34 0",
];
const NODES = PATHS.slice(0, 7).flatMap((d) => [...d.matchAll(/[ML](\d+) (\d+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const));

export function Wordmark() {
  return <span className="fg-wordmark"><small className="fg-wm-top">CHRISTMAS</small>FREE<span>GAIN</span></span>;
}

export function AuthIntro({ play, onDone }: { play: boolean; onDone: () => void }) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!play) return;
    const t = window.setTimeout(() => done.current(), INTRO_MS);
    return () => window.clearTimeout(t);
  }, [play]);
  return (
    <div className="fga-intro" data-play={play} aria-hidden="true" onClick={() => done.current()}>
      {play && (
        <>
          <div className="fga-intro-logo">
            <img src="/logo.webp" alt="" />
            <svg viewBox="-20 -20 552 552">
              <path className="guide" d="M40 -20V532M472 -20V532M256 -20V532M-20 40H532M-20 472H532M-20 209H532" />
              {PATHS.map((d, i) => <path key={d} className="line" d={d} pathLength={1} style={{ animationDelay: `${0.3 + i * 0.14}s` }} />)}
              {NODES.map(([x, y], i) => <rect key={i} x={x - 5} y={y - 5} width="10" height="10" style={{ animationDelay: `${0.35 + i * 0.038}s` }} />)}
            </svg>
          </div>
          <div className="fga-intro-text">
            <Wordmark />
            <i />
            <p>Jouez avec mesure. 18+</p>
          </div>
        </>
      )}
    </div>
  );
}

const BOLT = "M62 0 L52 46 L66 58 L40 112 L55 124 L30 190 L44 204 L22 262 L34 280 L18 360";
const FORKS = "M40 112 L18 138 L22 158 M30 190 L58 224 L52 250 M22 262 L4 290";

export function Bolts() {
  return (
    <div className="fga-bolts" aria-hidden="true">
      {[0, 1, 2].map((n) => (
        <svg key={n} className={`fga-bolt b${n}`} viewBox="0 0 80 360" preserveAspectRatio="none">
          <path d={BOLT} /><path className="fork" d={FORKS} />
        </svg>
      ))}
    </div>
  );
}
