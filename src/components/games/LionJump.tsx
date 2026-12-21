import { askTopUp } from "@/lib/store";
import { useTimers, useOnLeave } from "@/lib/use-timers";
/**
 * Lion Jump — Le lion tente de sauter par-dessus des flaques d'eau.
 * Retour joueur 96 % quel que soit le moment où l'on encaisse : la 1re flaque réussit avec 0,96 / son multiplicateur,
 * les suivantes avec 1 / leur multiplicateur (petite x1.4 → 71 %, moyenne x2 → 50 %, grande x3 → 33 %).
 */
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { StakeInput, ActionButton, useBet } from "./StakePanel";
import { fmtF } from "@/lib/format";
import { cn } from "@/lib/utils";

type Puddle = { id: number; x: number; size: "small" | "medium" | "large"; mult: number };
type Phase = "idle" | "running" | "jumping" | "landed" | "fell" | "won";

const PUDDLE_MULT = { small: 1.4, medium: 2, large: 3 };
const RTP = 0.96;
/** Chance de réussir une flaque : la marge de 4 % est prise une seule fois, sur le 1er saut. */
const winProb = (mult: number, first: boolean) => (first ? RTP : 1) / mult;

function genPuddles(): Puddle[] {
  const sizes: (keyof typeof PUDDLE_MULT)[] = ["small", "medium", "large"];
  const count = 3 + Math.floor(Math.random() * 2); // 3 ou 4 flaques
  const result: Puddle[] = [];
  for (let i = 0; i < count; i++) {
    const size = sizes[Math.floor(Math.random() * sizes.length)]!;
    result.push({
      id: i,
      x: 15 + i * 22 + Math.random() * 4,
      size,
      mult: PUDDLE_MULT[size],
    });
  }
  return result;
}

// SVG Lion simple mais reconnaissable
function Lion({ phase, x }: { phase: Phase; x: number }) {
  const isJumping = phase === "jumping";
  const isFell = phase === "fell";
  const y = isJumping ? 28 : isFell ? 68 : 62;

  // Vraie photo du lion : déposer un PNG détouré (fond transparent, de profil, tourné vers la droite) dans public/lion.png.
  const [photo, setPhoto] = useState(false);
  useEffect(() => { const i = new Image(); i.onload = () => setPhoto(true); i.src = "/lion.png"; }, []);
  if (photo) return (
    <g transform={`translate(${Math.min(82, Math.max(18, x))}, ${y})`} style={{ transition: "transform 0.35s cubic-bezier(0.4,0,0.2,1)" }}>
      <image href="/lion.png" x="-17" y="-14" width="34" height="28" preserveAspectRatio="xMidYMax meet" transform={isJumping ? "rotate(-12)" : isFell ? "rotate(35)" : undefined} />
    </g>
  );

  return (
    <g transform={`translate(${x}, ${y})`} style={{ transition: "transform 0.35s cubic-bezier(0.4,0,0.2,1)" }}>
      {/* Corps */}
      <ellipse cx="0" cy="4" rx="11" ry="7" fill="#c8841a" />
      {/* Tête */}
      <circle cx="10" cy="-1" r="7" fill="#c8841a" />
      {/* Crinière */}
      <circle cx="10" cy="-1" r="9" fill="#7a3f00" fillOpacity="0.6" />
      <circle cx="10" cy="-1" r="7" fill="#c8841a" />
      {/* Yeux */}
      <circle cx="13" cy="-3" r="1.5" fill="white" />
      <circle cx="13.5" cy="-3" r="0.8" fill="#2a1a00" />
      {/* Nez */}
      <ellipse cx="16" cy="1" rx="2" ry="1.2" fill="#8a3a00" />
      {/* Bouche */}
      <path d="M15 2 Q16 3.5 17 2" stroke="#5a2a00" strokeWidth="0.6" fill="none" />
      {/* Queue */}
      <path d="M-11 4 Q-18 -2 -16 8" stroke="#c8841a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <circle cx="-16" cy="8" r="2.5" fill="#7a3f00" />
      {/* Pattes */}
      {!isJumping && !isFell && (
        <>
          <rect x="-7" y="8" width="4" height="6" rx="2" fill="#b8740a" />
          <rect x="0" y="8" width="4" height="6" rx="2" fill="#b8740a" />
        </>
      )}
      {isJumping && (
        <>
          <path d="M-7 6 Q-10 -2 -6 -4" stroke="#b8740a" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M2 6 Q6 -2 8 -6" stroke="#b8740a" strokeWidth="4" fill="none" strokeLinecap="round" />
        </>
      )}
      {isFell && (
        <>
          <path d="M-7 6 Q-12 10 -8 14" stroke="#b8740a" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M2 6 Q8 10 6 15" stroke="#b8740a" strokeWidth="4" fill="none" strokeLinecap="round" />
          {/* Splash */}
          {[0, 60, 120, 180, 240, 300].map((a, i) => (
            <line key={i} x1="0" y1="8" x2={Math.cos((a * Math.PI) / 180) * 12} y2={8 + Math.sin((a * Math.PI) / 180) * 8}
              stroke="#4a9eff" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
          ))}
        </>
      )}
    </g>
  );
}

// SVG Flaque d'eau
function Puddle({ p, active, cleared }: { p: Puddle; active: boolean; cleared: boolean }) {
  const w = p.size === "small" ? 10 : p.size === "medium" ? 14 : 20;
  return (
    <g transform={`translate(${p.x}, 72)`}>
      <ellipse cx="0" cy="0" rx={w} ry={w * 0.35}
        fill={cleared ? "#3ddc84" : active ? "#4a9eff" : "#1a5faa"}
        fillOpacity={cleared ? "0.5" : active ? "0.9" : "0.6"}
        stroke={cleared ? "#3ddc84" : active ? "#7bcfff" : "#2a7fcc"}
        strokeWidth="0.8"
      />
      {!cleared && <ellipse cx="-2" cy="-0.5" rx={w * 0.4} ry={w * 0.1} fill="white" fillOpacity="0.3" />}
      {/* Multiplicateur */}
      <text y="-6" textAnchor="middle" fontSize="4.5" fontWeight="800" fontFamily="JetBrains Mono, monospace"
        fill={cleared ? "#3ddc84" : active ? "#7bcfff" : "#aad4ff"}>
        x{p.mult}
      </text>
      {/* Taille label */}
      <text y="8" textAnchor="middle" fontSize="3" fill={cleared ? "#3ddc84" : "#6aadff"} fillOpacity="0.8">
        {p.size === "small" ? "petite" : p.size === "medium" ? "moyenne" : "grande"} · {Math.round(winProb(p.mult, p.id === 0) * 100)}%
      </text>
    </g>
  );
}

export function LionJump() {
  const { take, pay } = useBet();
  const { later, snd } = useTimers();
  const [stake, setStake] = useState(500);
  const [phase, setPhase] = useState<Phase>("idle");
  const [lionX, setLionX] = useState(5);
  const [puddles, setPuddles] = useState<Puddle[]>([]);
  const [currentPuddle, setCurrentPuddle] = useState(0);
  const [cleared, setCleared] = useState<number[]>([]);
  const [mult, setMult] = useState(1);
  const [hist, setHist] = useState<{ won: boolean; v: string }[]>([]);
  const [autoplay, setAutoplay] = useState(false);
  const autoRef = useRef(false);
  autoRef.current = autoplay;
  // Quitter en cours de partie : on encaisse ce qui est acquis (mise rendue si le lion n'a pas encore sauté).
  useOnLeave(() => { if (phase === "running") pay(stake, "Lion Jump"); else if (phase === "landed") pay(Math.floor(stake * mult), "Lion Jump"); });

  const start = () => {
    if (!take(stake, "Lion Jump")) { askTopUp(); setAutoplay(false); return; }
    snd("play");
    const ps = genPuddles();
    setPuddles(ps);
    setCurrentPuddle(0);
    setCleared([]);
    setMult(1);
    setLionX(5);
    setPhase("running");
  };

  const jump = () => {
    if (phase !== "running" && phase !== "landed") return;
    const p = puddles[currentPuddle];
    if (!p) return;
    setPhase("jumping");
    const fell = Math.random() >= winProb(p.mult, currentPuddle === 0);

    setTimeout(() => {
      if (fell) {
        // Lion tombe dans la flaque
        snd("lose");
        setPhase("fell");
        setLionX(p.x - 4);
        const finalMult = mult;
        setHist((h) => [{ won: false, v: `x${finalMult.toFixed(1)} 💧` }, ...h].slice(0, 12));
        toast.error(`Lion tombé ! Mise perdue.`);
        setTimeout(() => {
          setPhase("idle");
          if (autoRef.current) later(start, 1200);
        }, 1200);
      } else {
        // Lion passe !
        const newMult = mult * p.mult;
        setMult(newMult);
        setCleared((c) => [...c, p.id]);
        setLionX(p.x + 10);
        snd("cash");
        const next = currentPuddle + 1;
        if (next >= puddles.length) {
          // Toutes les flaques passées
          setPhase("won");
          snd("win");
          const win = Math.floor(stake * newMult);
          pay(win, "Lion Jump");
          setHist((h) => [{ won: true, v: `x${newMult.toFixed(1)} 🏆` }, ...h].slice(0, 12));
          toast.success(`Lion vainqueur ! +${fmtF(win)}`);
          setTimeout(() => {
            setPhase("idle");
            if (autoRef.current) later(start, 1200);
          }, 1500);
        } else {
          setCurrentPuddle(next);
          setPhase("landed");
          toast(`Flaque passée ! Mult x${newMult.toFixed(1)} — continuer ?`, { duration: 1500 });
        }
      }
    }, 350);
  };

  const cashout = () => {
    if (phase !== "landed" || mult <= 1) return;
    const win = Math.floor(stake * mult);
    snd("cashout");
    pay(win, "Lion Jump");
    setHist((h) => [{ won: true, v: `x${mult.toFixed(1)} 💰` }, ...h].slice(0, 12));
    toast.success(`Encaissé ${fmtF(win)} !`);
    setPhase("idle");
  };

  const toggleAuto = () => {
    if (!autoplay) { setAutoplay(true); autoRef.current = true; start(); }
    else { setAutoplay(false); autoRef.current = false; }
  };

  const curPuddle = puddles[currentPuddle];

  return (
    <div className="space-y-3">
      {/* Historique */}
      <div className="flex gap-1 overflow-x-auto no-scrollbar">
        {hist.map((h, i) => (
          <span key={i} className={cn(
            "num shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold",
            h.won ? "border-gain/50 text-gain" : "border-loss/50 text-loss"
          )}>{h.v}</span>
        ))}
      </div>

      {/* Terrain de jeu SVG */}
      <div className="relative overflow-hidden rounded-2xl border bg-card"
        style={{ background: "linear-gradient(180deg, #2d5a1a 0%, #3a7a22 50%, #5a9e3a 100%)" }}>
        <svg viewBox="0 0 100 90" className="w-full" style={{ minHeight: 200 }}>
          {/* Ciel */}
          <defs>
            <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#87ceeb" />
              <stop offset="100%" stopColor="#c8e8f4" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="100" height="90" fill="url(#sky)" />

          {/* Nuages */}
          <ellipse cx="20" cy="12" rx="8" ry="4" fill="white" fillOpacity="0.8" />
          <ellipse cx="25" cy="10" rx="6" ry="3.5" fill="white" fillOpacity="0.8" />
          <ellipse cx="70" cy="15" rx="7" ry="3.5" fill="white" fillOpacity="0.7" />
          <ellipse cx="75" cy="13" rx="5" ry="3" fill="white" fillOpacity="0.7" />

          {/* Sol herbu */}
          <rect x="0" y="68" width="100" height="22" fill="#4a7a1a" />
          <rect x="0" y="68" width="100" height="4" fill="#5a9e2a" />

          {/* Herbe décorative */}
          {[8, 20, 35, 50, 65, 80, 92].map((x, i) => (
            <g key={i} transform={`translate(${x}, 68)`}>
              <path d={`M0 0 Q-2 -5 0 -8`} stroke="#3a6a0a" strokeWidth="0.8" fill="none" />
              <path d={`M0 0 Q2 -4 1 -7`} stroke="#4a8a1a" strokeWidth="0.8" fill="none" />
            </g>
          ))}

          {/* Flaques */}
          {puddles.map((p) => (
            <Puddle key={p.id} p={p} active={p.id === puddles[currentPuddle]?.id} cleared={cleared.includes(p.id)} />
          ))}

          {/* Lion */}
          {(phase !== "idle" || puddles.length > 0) && (
            <Lion phase={phase} x={lionX} />
          )}

          {/* Message résultat overlay */}
          {phase === "won" && (
            <text x="50" y="40" textAnchor="middle" fontSize="10" fontWeight="900" fill="#f5b700"
              style={{ textShadow: "0 2px 8px rgba(0,0,0,0.5)" }}>
              🏆 BRAVO !
            </text>
          )}
          {phase === "fell" && (
            <text x="50" y="40" textAnchor="middle" fontSize="8" fontWeight="900" fill="#ff4444">
              💧 TOMBÉ !
            </text>
          )}
          {phase === "idle" && puddles.length === 0 && (
            <text x="50" y="45" textAnchor="middle" fontSize="6" fill="white" fillOpacity="0.7">
              Appuyez sur Lancer pour commencer
            </text>
          )}
        </svg>

        {/* Multiplicateur actuel */}
        {phase === "landed" && (
          <div className="absolute right-3 top-3 rounded-xl bg-black/50 px-3 py-1.5 text-center backdrop-blur">
            <div className="eyebrow text-[9px] text-white/70">Multiplicateur</div>
            <div className="num text-xl font-black text-amber">x{mult.toFixed(1)}</div>
            <div className="num text-xs text-white/70">= {fmtF(Math.floor(stake * mult))}</div>
          </div>
        )}
      </div>

      {/* Info probabilité */}
      <div className="flex gap-2 rounded-lg border bg-card/50 p-2.5 text-xs text-muted-foreground">
        <span>🦁</span>
        <span>Chaque flaque a sa chance de réussite (indiquée dessous) : plus elle est grande, plus le gain est élevé et plus c'est risqué. Encaissez tôt ou tentez-les toutes !</span>
      </div>

      {/* Prochaine flaque info */}
      {phase === "running" || phase === "landed" ? (
        <div className="rounded-lg border bg-amber/10 px-3 py-2 text-sm">
          <span className="text-muted-foreground">Prochaine flaque : </span>
          <span className="font-semibold capitalize">{curPuddle?.size}</span>
          <span className="num ml-2 font-bold text-amber">× {curPuddle?.mult}</span>
          <span className="ml-2 text-muted-foreground">→ {fmtF(Math.floor(stake * mult * (curPuddle?.mult ?? 1)))}</span>
        </div>
      ) : null}

      {/* Controls */}
      <div className="space-y-2 rounded-lg border p-3">
        <StakeInput stake={stake} setStake={setStake} disabled={phase !== "idle"} />
        <div className="grid grid-cols-2 gap-2">
          {phase === "idle" ? (
            <>
              <ActionButton onClick={start}>🦁 Lancer · {fmtF(stake)}</ActionButton>
              <button onClick={toggleAuto}
                className={cn(
                  "press h-12 rounded-lg border text-xs font-semibold",
                  autoplay ? "border-loss bg-loss/20 text-loss" : "border-muted-foreground text-muted-foreground"
                )}>
                {autoplay ? "Stop Auto" : "Auto-play"}
              </button>
            </>
          ) : phase === "running" || phase === "landed" ? (
            <>
              <ActionButton onClick={jump} disabled={phase !== "running" && phase !== "landed"}>
                {"🦁 Sauter !"}
              </ActionButton>
              <ActionButton tone="amber" onClick={cashout} disabled={phase !== "landed" || mult <= 1}>
                💰 Encaisser {mult > 1 ? fmtF(Math.floor(stake * mult)) : ""}
              </ActionButton>
            </>
          ) : (
            <ActionButton onClick={start} disabled={phase === "jumping" || phase === "fell" || phase === "won"}>
              {phase === "fell" || phase === "won" ? "Chargement…" : "Rejouer"}
            </ActionButton>
          )}
        </div>
      </div>
    </div>
  );
}
