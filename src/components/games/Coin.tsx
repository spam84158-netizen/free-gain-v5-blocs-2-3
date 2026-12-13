import { askTopUp } from "@/lib/store";
import { useTimers, useOnLeave } from "@/lib/use-timers";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { StakeInput, ActionButton, History, useBet } from "./StakePanel";
import { fmtF } from "@/lib/format";
import coinImg from "@/assets/games/coin.webp";
import { cn } from "@/lib/utils";

export function Coin() {
  const { take, pay } = useBet();
  const { later, snd } = useTimers();
  const [stake, setStake] = useState(500);
  const [side, setSide] = useState<"pile" | "face">("pile");
  const [streak, setStreak] = useState(0);
  const [flipping, setFlipping] = useState(false);
  const [rot, setRot] = useState(0);
  const [hist, setHist] = useState<{ v: string; win: boolean }[]>([]);
  const [autoplay, setAutoplay] = useState(false);
  const autoRef = useRef(false);
  autoRef.current = autoplay;
  const mult = Math.pow(1.94, streak);
  useOnLeave(() => { if (streak > 0) pay(Math.floor(stake * mult), "Free Coin"); });

  const flip = () => {
    if (flipping) return;
    if (streak === 0 && !take(stake, "Free Coin")) { askTopUp(); setAutoplay(false); autoRef.current = false; return; }
    setFlipping(true);
    snd("play");
    const res: "pile" | "face" = Math.random() < 0.5 ? "pile" : "face";
    setRot((r) => r + 1800 + (res === "face" ? 180 : 0) - (r % 360));
    setTimeout(() => {
      setFlipping(false);
      const win = res === side;
      setHist((h) => [{ v: res === "pile" ? "P" : "F", win }, ...h].slice(0, 15));
      if (win) {
        snd("cash");
        setStreak((s) => s + 1);
        toast.success(`${res === "pile" ? "Pile" : "Face"} — Correct ! x${Math.pow(1.94, streak + 1).toFixed(2)}`);
        if (autoRef.current) later(() => { if (autoRef.current) flip(); }, 1000);
      } else {
        snd("lose");
        setStreak(0);
        setAutoplay(false);
        autoRef.current = false;
        toast.error(`${res === "pile" ? "Pile" : "Face"} — Perdu !`);
      }
    }, 1400);
  };

  const cash = () => {
    const w = Math.floor(stake * mult);
    snd("cashout");
    pay(w, "Free Coin");
    setStreak(0);
    setAutoplay(false);
    autoRef.current = false;
    toast.success(`Encaissé ${fmtF(w)} !`);
  };

  const toggleAuto = () => {
    if (!autoplay) { setAutoplay(true); autoRef.current = true; flip(); }
    else { setAutoplay(false); autoRef.current = false; }
  };

  return (
    <div className="space-y-3">
      <History items={hist} />
      <div className="flex aspect-[4/3] flex-col items-center justify-center rounded-xl border bg-card [perspective:800px]">
        <div
          className="relative size-40"
          style={{
            transformStyle: "preserve-3d",
            transform: `rotateY(${rot}deg)`,
            transition: "transform 1.4s cubic-bezier(.2,.8,.2,1)",
          }}
        >
          {/* Face PILE */}
          <div className="absolute inset-0 overflow-hidden rounded-full border-4 border-amber [backface-visibility:hidden] shadow-xl">
            <img src={coinImg} alt="Pile" className="size-full scale-150 object-cover" />
            <span className="font-display absolute bottom-2 w-full text-center text-sm font-bold drop-shadow">PILE</span>
          </div>
          {/* Face FACE */}
          <div className="absolute inset-0 flex items-center justify-center rounded-full border-4 border-amber bg-amber/20 [backface-visibility:hidden] [transform:rotateY(180deg)] shadow-xl">
            <span className="font-display text-2xl font-bold text-amber">FACE</span>
          </div>
        </div>

        {/* Streak indicator */}
        <div className="mt-4 flex items-center gap-3">
          <div className="num text-sm text-muted-foreground">
            Série <span className="font-bold text-foreground">{streak}</span>
          </div>
          {streak > 0 && (
            <div className="num rounded-full bg-amber/20 px-3 py-1 text-sm font-bold text-amber">
              x{mult.toFixed(2)}
            </div>
          )}
        </div>
      </div>

      <div className="space-y-3 rounded-lg border p-3">
        <StakeInput stake={stake} setStake={setStake} disabled={streak > 0 || flipping} />

        {/* Choix pile ou face */}
        <div className="grid grid-cols-2 gap-2">
          {(["pile", "face"] as const).map((s) => (
            <button key={s} onClick={() => setSide(s)} disabled={streak > 0}
              className={cn("press h-10 rounded-md border text-sm capitalize font-semibold",
                side === s ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground"
              )}>
              {s}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <ActionButton disabled={flipping} onClick={flip}>
            {streak ? "Rejouer" : `Lancer · ${fmtF(stake)}`}
          </ActionButton>
          <ActionButton tone="amber" disabled={!streak || flipping} onClick={cash}>
            {streak ? `Encaisser ${fmtF(Math.floor(stake * mult))}` : "Encaisser"}
          </ActionButton>
        </div>

        {streak === 0 && !flipping && (
          <button
            onClick={toggleAuto}
            className={cn(
              "press h-10 w-full rounded-lg border text-xs font-semibold",
              autoplay ? "border-loss bg-loss/20 text-loss" : "border-muted-foreground text-muted-foreground"
            )}
          >
            {autoplay ? "Arrêter l'auto-play" : "Auto-play (enchaîner les lancers)"}
          </button>
        )}
      </div>
    </div>
  );
}
