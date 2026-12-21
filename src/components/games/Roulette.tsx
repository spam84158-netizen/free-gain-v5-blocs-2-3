import { askTopUp } from "@/lib/store";
import { useTimers } from "@/lib/use-timers";
import { useState, useRef } from "react";
import { toast } from "sonner";
import { StakeInput, ActionButton, History, useBet } from "./StakePanel";
import { fmtF } from "@/lib/format";
import { cn } from "@/lib/utils";

// ── Données roulette européenne ──────────────────────────────────────────────
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
// Ordre européen officiel des numéros sur la roue
const WHEEL_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const N = WHEEL_ORDER.length; // 37
const SEG_DEG = 360 / N;

type BetKind = "rouge" | "noir" | "pair" | "impair" | "1-18" | "19-36" | number;

function payoutMult(b: BetKind, r: number): number {
  if (typeof b === "number") return b === r ? 36 : 0;
  if (r === 0) return 0;
  if (b === "rouge") return RED.has(r) ? 2 : 0;
  if (b === "noir") return !RED.has(r) ? 2 : 0;
  if (b === "pair") return r % 2 === 0 ? 2 : 0;
  if (b === "impair") return r % 2 === 1 ? 2 : 0;
  if (b === "1-18") return r <= 18 ? 2 : 0;
  if (b === "19-36") return r >= 19 ? 2 : 0;
  return 0;
}

function segColor(n: number) {
  if (n === 0) return "#1a7a3a";
  return RED.has(n) ? "#c0392b" : "#1a1a1a";
}

function segTextColor() {
  return "#ffffff";
}

// SVG path pour un secteur (wedge) de la roue
function wedgePath(i: number, r: number, ri: number): string {
  const a1 = ((i * SEG_DEG - 90) * Math.PI) / 180;
  const a2 = (((i + 1) * SEG_DEG - 90) * Math.PI) / 180;
  const x1 = 50 + r * Math.cos(a1), y1 = 50 + r * Math.sin(a1);
  const x2 = 50 + r * Math.cos(a2), y2 = 50 + r * Math.sin(a2);
  const xi1 = 50 + ri * Math.cos(a1), yi1 = 50 + ri * Math.sin(a1);
  const xi2 = 50 + ri * Math.cos(a2), yi2 = 50 + ri * Math.sin(a2);
  return `M${xi1} ${yi1} L${x1} ${y1} A${r} ${r} 0 0 1 ${x2} ${y2} L${xi2} ${yi2} A${ri} ${ri} 0 0 0 ${xi1} ${yi1}Z`;
}

// Position text au milieu d'un secteur
function textPos(i: number, r: number): { x: number; y: number; rot: number } {
  const a = ((i + 0.5) * SEG_DEG - 90) * (Math.PI / 180);
  return { x: 50 + r * Math.cos(a), y: 50 + r * Math.sin(a), rot: (i + 0.5) * SEG_DEG - 90 };
}

export function Roulette() {
  const { take, pay } = useBet();
  const { later, snd } = useTimers();
  const [stake, setStake] = useState(500);
  const [bet, setBet] = useState<BetKind>("rouge");
  const [result, setResult] = useState<number | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [rotDeg, setRotDeg] = useState(0);
  const [ballAngle, setBallAngle] = useState(0);
  const [ballR, setBallR] = useState(42);
  const [hist, setHist] = useState<number[]>([]);
  const animRef = useRef<number | null>(null);
  const [autoplay, setAutoplay] = useState(false);
  const autoRef = useRef(false);
  autoRef.current = autoplay;

  const nTone = (n: number) =>
    n === 0 ? "bg-[#1a7a3a] text-white" : RED.has(n) ? "bg-loss text-white" : "bg-foreground text-background";

  const go = () => {
    if (spinning) return;
    if (!take(stake, "Roulette")) { askTopUp(); setAutoplay(false); return; }

    const finalNum = Math.floor(Math.random() * 37);
    // Trouver l'index du numéro dans WHEEL_ORDER
    const idx = WHEEL_ORDER.indexOf(finalNum);
    // Rotation cible : le secteur idx doit se retrouver en haut (moins l'offset initial)
    const targetWheelRot = 360 * 6 + (360 - idx * SEG_DEG - SEG_DEG / 2);
    setSpinning(true);
    setResult(null);
    snd("play");

    // Animation de la roue
    const startRot = rotDeg;
    const endRot = startRot + targetWheelRot - (startRot % 360);
    setRotDeg(endRot);

    // Animation de la bille : spirale vers le centre
    const startTime = performance.now();
    const duration = 4200;
    let bAngle = ballAngle;
    let lastTick = 0;
    const animateBall = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const ease = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      // La bille tourne dans le sens inverse de la roue, puis s'immobilise
      bAngle = ballAngle - ease * 720 + idx * SEG_DEG;
      const tk = Math.floor(ease * 36);
      if (tk !== lastTick) { lastTick = tk; snd("tick"); } // la bille passe sur les cases
      const r = 42 - ease * 10; // rayon diminue en fin
      setBallAngle(bAngle);
      setBallR(Math.max(32, r));
      if (t < 1) {
        animRef.current = requestAnimationFrame(animateBall);
      } else {
        // Résultat
        const m = payoutMult(bet, finalNum);
        setResult(finalNum);
        setHist((h) => [finalNum, ...h].slice(0, 15));
        setBallR(32);
        setSpinning(false);
        if (m) {
          snd("win");
          pay(stake * m, "Roulette");
          toast.success(`${finalNum} — gain ${fmtF(stake * m)}`);
        } else {
          snd("lose");
          toast.error(`${finalNum} — perdu`);
        }
        if (autoRef.current) {
          later(() => { if (autoRef.current) go(); }, 1800);
        }
      }
    };
    animRef.current = requestAnimationFrame(animateBall);
  };

  const toggleAuto = () => {
    if (!autoplay) { setAutoplay(true); go(); }
    else setAutoplay(false);
  };

  // Coordonnées de la bille
  const bRad = (ballAngle * Math.PI) / 180;
  const bx = 50 + ballR * Math.cos(bRad);
  const by = 50 + ballR * Math.sin(bRad);

  return (
    <div className="space-y-3">
      {/* Historique */}
      <div className="flex gap-1 overflow-x-auto no-scrollbar">
        {hist.map((h, i) => (
          <span key={i} className={cn("num flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold", nTone(h))}>
            {h}
          </span>
        ))}
      </div>

      {/* Roue SVG */}
      <div className="relative flex justify-center rounded-xl border bg-card p-3">
        {/* Marqueur en haut */}
        <div className="absolute left-1/2 top-2 z-20 h-0 w-0 -translate-x-1/2 border-x-[8px] border-t-[14px] border-x-transparent border-t-foreground drop-shadow" />

        <div className="relative" style={{ width: 240, height: 240 }}>
          {/* Roue SVG */}
          <svg
            viewBox="0 0 100 100"
            className="absolute inset-0 size-full drop-shadow-xl"
            style={{
              transform: `rotate(${rotDeg}deg)`,
              transition: spinning ? "transform 4.2s cubic-bezier(0.15, 0.85, 0.2, 1)" : "none",
            }}
          >
            {/* Anneau externe */}
            <circle cx="50" cy="50" r="49" fill="#7a3310" stroke="#d9a53a" strokeWidth="1.2" />
            {/* Secteurs */}
            {WHEEL_ORDER.map((n, i) => {
              const tp = textPos(i, 42);
              return (
                <g key={i}>
                  <path d={wedgePath(i, 48, 20)} fill={segColor(n)} stroke="#2a1a0a" strokeWidth="0.3" />
                  <text
                    x={tp.x} y={tp.y}
                    fontSize="3.8"
                    fontWeight="700"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={segTextColor()}
                    transform={`rotate(${tp.rot} ${tp.x} ${tp.y})`}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {n}
                  </text>
                </g>
              );
            })}
            {/* Centre décoratif */}
            <circle cx="50" cy="50" r="19.5" fill="#1a0d00" stroke="#c8a84b" strokeWidth="0.8" />
            <circle cx="50" cy="50" r="12" fill="#2a1a0a" stroke="#c8a84b" strokeWidth="0.4" />
            <circle cx="50" cy="50" r="6" fill="#c8a84b" />
            <circle cx="50" cy="50" r="3" fill="#1a0d00" />
          </svg>

          {/* Bille (ne tourne pas avec la roue) */}
          {spinning || result !== null ? (
            <svg viewBox="0 0 100 100" className="absolute inset-0 size-full pointer-events-none">
              <circle
                cx={bx}
                cy={by}
                r="2.2"
                fill="white"
                stroke="#aaa"
                strokeWidth="0.4"
                style={{ filter: "drop-shadow(0 0 2px rgba(255,255,255,0.8))" }}
              />
            </svg>
          ) : null}

          {/* Résultat centré */}
          {result !== null && !spinning && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span className={cn(
                "num flex size-16 items-center justify-center rounded-full text-2xl font-black ring-4 ring-amber shadow-xl",
                result === 0 ? "bg-[#1a7a3a] text-white" : RED.has(result) ? "bg-loss text-white" : "bg-foreground text-background"
              )}>
                {result}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Table de paris */}
      <div className="grid grid-cols-[auto_1fr] gap-1">
        <button
          onClick={() => setBet(0)}
          className={cn("num row-span-3 w-10 rounded-md text-xs font-black bg-[#1a7a3a] text-white", bet === 0 && "ring-2 ring-amber")}
        >0</button>
        <div className="grid grid-cols-12 gap-0.5">
          {[3, 2, 1].flatMap((row) => Array.from({ length: 12 }, (_, c) => c * 3 + row)).map((n) => (
            <button
              key={n}
              onClick={() => setBet(n)}
              className={cn(
                "num aspect-[3/4] rounded text-[9px] font-bold leading-none",
                RED.has(n) ? "bg-loss/80 text-white" : "bg-foreground/80 text-background",
                bet === n && "ring-2 ring-amber scale-105"
              )}
            >
              {n}
            </button>
          ))}
        </div>
        {/* Colonnes */}
        <div className="col-start-2 grid grid-cols-3 gap-0.5 mt-0.5">
          {["2:1", "2:1", "2:1"].map((l, i) => (
            <button key={i} onClick={() => setBet(i === 0 ? "1-18" : i === 1 ? "pair" : "19-36")}
              className={cn("press h-7 rounded border text-[10px] font-semibold",
                bet === (i === 0 ? "1-18" : i === 1 ? "pair" : "19-36") && "border-amber text-amber"
              )}>{l}</button>
          ))}
        </div>
      </div>

      {/* Mises simples */}
      <div className="grid grid-cols-3 gap-1">
        {(["rouge", "noir", "pair", "impair", "1-18", "19-36"] as const).map((b) => (
          <button
            key={b}
            onClick={() => setBet(b)}
            className={cn(
              "press h-10 rounded-md border text-xs font-semibold capitalize",
              bet === b && "border-amber bg-amber/10 text-amber",
              b === "rouge" && "border-loss/60 text-loss",
              b === "noir" && "border-muted-foreground",
            )}
          >
            {b} · x2
          </button>
        ))}
      </div>

      {/* Mise sélectionnée */}
      {typeof bet === "number" && bet > 0 && (
        <div className="rounded-md border border-amber/40 bg-amber/10 px-3 py-1.5 text-center text-sm">
          Numéro plein <span className="num font-bold">{bet}</span> · x36
        </div>
      )}

      {/* Panel de mise et action */}
      <div className="space-y-3 rounded-lg border p-3">
        <StakeInput stake={stake} setStake={setStake} disabled={spinning} />
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <ActionButton disabled={spinning} onClick={go}>
            {spinning ? "La bille tourne…" : `Lancer · ${typeof bet === "number" ? `n°${bet} (x36)` : bet}`}
          </ActionButton>
          <button
            onClick={toggleAuto}
            className={cn(
              "press h-12 rounded-lg border px-4 text-xs font-semibold",
              autoplay ? "border-loss bg-loss/20 text-loss" : "border-muted-foreground text-muted-foreground"
            )}
          >
            {autoplay ? "Stop" : "Auto"}
          </button>
        </div>
      </div>
    </div>
  );
}
