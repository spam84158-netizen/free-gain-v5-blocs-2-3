import { askTopUp } from "@/lib/store";
import { useContext, useState } from "react";
import { GameSlug } from "./StakePanel";
import { themeFor } from "@/lib/game-themes";
import { gameBySlug } from "@/lib/games";
import { toast } from "sonner";
import { Crown, Gem, Cherry, Bell, Star, Zap } from "lucide-react";
import { StakeInput, ActionButton, useBet } from "./StakePanel";
import { fmtF } from "@/lib/format";
import { sfx } from "@/lib/sfx";

const SYM = [
  { I: Cherry, c: "text-loss", w: 30, pay: 10 }, { I: Bell, c: "text-amber", w: 24, pay: 15 }, { I: Star, c: "text-sky", w: 18, pay: 25 },
  { I: Zap, c: "text-primary", w: 12, pay: 45 }, { I: Gem, c: "text-gain", w: 8, pay: 110 }, { I: Crown, c: "text-amber", w: 4, pay: 300 },
];
/** Gain par ligne = (mise / 5) x pay. Trois symboles identiques paient `pay` ; deux identiques à gauche (le 3e différent) paient PAIR.
 *  Retour joueur calculé sur l'ensemble des tirages : 95,97 %. */
const PAIR = 0.5;
const total = SYM.reduce((a, s) => a + s.w, 0);
const draw = () => { let r = Math.random() * total; for (let i = 0; i < SYM.length; i++) { r -= SYM[i]!.w; if (r <= 0) return i; } return 0; };
const LINES = [[0, 0, 0], [1, 1, 1], [2, 2, 2], [0, 1, 2], [2, 1, 0]];

export function Slots() {
  const { take, settle } = useBet();
  const slug = useContext(GameSlug);
  const th = themeFor(slug);
  const em = th?.slots;
  const title = gameBySlug(slug ?? "")?.name ?? "Slots";
  const [stake, setStake] = useState(500);
  const [grid, setGrid] = useState<number[][]>([[0, 1, 2], [3, 4, 5], [2, 1, 0]]);
  const [spin, setSpin] = useState(false);
  const [wins, setWins] = useState<number[]>([]);
  const go = () => {
    if (!take(stake, title)) { askTopUp(); return; }
    setSpin(true); setWins([]); sfx("play");
    let k = 0; const t = setInterval(() => {
      if (k % 2 === 0) sfx("tick");
      setGrid(Array.from({ length: 3 }, () => [draw(), draw(), draw()]));
      if (++k > 14) {
        clearInterval(t);
        const g = Array.from({ length: 3 }, () => [draw(), draw(), draw()]); setGrid(g); setSpin(false);
        let won = 0; const wl: number[] = [];
        LINES.forEach((l, li) => { const a = g[0]![l[0]!]!, b = g[1]![l[1]!]!, c = g[2]![l[2]!]!; if (a === b && b === c) { won += (stake / 5) * SYM[a]!.pay; wl.push(li); } else if (a === b) { won += (stake / 5) * PAIR; wl.push(li); } });
        setWins(wl);
        settle(Math.floor(won), title, stake);
        sfx(won >= stake ? "win" : won > 0 ? "end" : "lose");
        if (won >= stake) toast.success(`${wl.length} ligne(s) — ${fmtF(won)}`);
        else toast.error(won ? `Retour ${fmtF(won)} · perte nette ${fmtF(stake - Math.floor(won))}` : "Aucune ligne gagnante");
      }
    }, 80);
  };
  return (
    <div className="space-y-3">
      <div className="rounded-lg border-2 bg-card p-2" style={th ? { borderColor: th.accent } : undefined}>
        <div className="grid grid-cols-3 gap-1.5">
          {grid.map((col, ci) => (
            <div key={ci} className="space-y-1.5">
              {col.map((s, ri) => { const S = SYM[s]!; const hl = wins.some((w) => LINES[w]![ci] === ri); return (
                <div key={ri} className={`flex aspect-square items-center justify-center rounded-md border bg-elevated ${hl ? "border-primary glow" : ""} ${spin ? "blur-[1px]" : ""}`}>
                  {em ? <span className="text-4xl leading-none">{em[s] === "🦁" ? <img src="/lion.png" alt="Lion" className="h-12" /> : em[s]}</span> : <S.I className={`size-10 ${S.c}`} strokeWidth={1.5} fill="currentColor" fillOpacity={0.15} />}
                </div>); })}
            </div>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-6 gap-1 text-center">{SYM.map((S, i) => <div key={i} className="rounded border p-1">{em ? <div className="text-base leading-none">{em[i]}</div> : <S.I className={`mx-auto size-4 ${S.c}`} />}<div className="num text-[10px]">x{S.pay / 5}</div></div>)}</div>
      <p className="text-center text-[11px] text-muted-foreground">Multiplicateur de la mise par ligne avec 3 symboles identiques. 2 identiques à gauche : x0.1 par ligne.</p>
      <div className="space-y-3 rounded-lg border p-3"><StakeInput stake={stake} setStake={setStake} disabled={spin} /><ActionButton disabled={spin} onClick={go}>Tourner · 5 lignes · {fmtF(stake)}</ActionButton></div>
    </div>
  );
}
