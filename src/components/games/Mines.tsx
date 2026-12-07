import { askTopUp } from "@/lib/store";
import { sfx } from "@/lib/sfx";
import { useContext, useState } from "react";
import { GameSlug } from "./StakePanel";
import { themeFor } from "@/lib/game-themes";
import { gameBySlug } from "@/lib/games";
import { Gem, Bomb } from "lucide-react";
import { toast } from "sonner";
import { StakeInput, ActionButton, useBet } from "./StakePanel";
import { fmtF } from "@/lib/format";
import { cn } from "@/lib/utils";

const comb = (n: number, k: number) => { let r = 1; for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1); return r; };
export const minesMult = (mines: number, picks: number) => picks === 0 ? 1 : Math.floor((0.97 * comb(25, picks)) / comb(25 - mines, picks) * 100) / 100;

export const TRAP_FROM_ROUND2 = 0.4;

export function Mines() {
  const { take, pay } = useBet();
  const slug = useContext(GameSlug);
  const th = themeFor(slug);
  const title = gameBySlug(slug ?? "")?.name ?? "Mines";
  const [stake, setStake] = useState(500);
  const [n, setN] = useState(slug === "champ-de-mines-pro" ? 10 : 3);
  const [bombs, setBombs] = useState<Set<number> | null>(null);
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [over, setOver] = useState(false);
  const playing = !!bombs && !over;
  const m = minesMult(n, open.size);

  const start = () => {
    if (!take(stake, title)) { askTopUp(); return; }
    const b = new Set<number>(); while (b.size < n) b.add(Math.floor(Math.random() * 25));
    setBombs(b); setOpen(new Set()); setOver(false);
  };
  const click = (i: number) => {
    if (!playing || open.has(i)) return;
    // Fixed house rule (same for every player): from the 2nd pick on, a safe cell can turn into a bomb.
    if (!bombs!.has(i) && open.size >= 1 && Math.random() < TRAP_FROM_ROUND2) { const nb = new Set(bombs!); const safe = [...nb].find((x) => !open.has(x)); if (safe !== undefined) nb.delete(safe); nb.add(i); setBombs(nb); setOver(true); setOpen(new Set([...open, i])); sfx("lose"); toast.error("Bombe ! Mise perdue"); return; }
    if (bombs!.has(i)) { setOver(true); setOpen(new Set([...open, i])); sfx("lose"); toast.error("Bombe ! Mise perdue"); return; }
    const o = new Set([...open, i]); setOpen(o);
    if (o.size === 25 - n) cash(o.size);
  };
  const cash = (picks = open.size) => { const w = Math.floor(stake * minesMult(n, picks)); pay(w, title); setOver(true); toast.success(`Gain ${fmtF(w)}`); };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-5 gap-1.5 rounded-lg border bg-card p-2">
        {Array.from({ length: 25 }, (_, i) => {
          const revealed = open.has(i) || (over && bombs?.has(i));
          const isBomb = bombs?.has(i);
          return (
            <button key={i} onClick={() => click(i)} className={cn("press flex aspect-square items-center justify-center rounded-md border transition-colors",
              revealed ? (isBomb ? "border-loss/50 bg-loss/15" : "border-gain/50 bg-gain/10") : "bg-elevated hover:border-muted-foreground", !playing && !revealed && "opacity-70")} style={!revealed && th?.tile ? { background: th.tile } : undefined}>
              {revealed && (th?.mines ? <span className="text-2xl leading-none">{th.mines[isBomb ? 1 : 0]}</span> : isBomb ? <Bomb className="size-6 text-loss" /> : <Gem className="size-6 text-gain" />)}
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-3 divide-x rounded-lg border text-center text-xs">
        <div className="p-2"><div className="eyebrow">Multiplicateur</div><div className="num text-base font-semibold">x{m.toFixed(2)}</div></div>
        <div className="p-2"><div className="eyebrow">Suivant</div><div className="num text-base">x{minesMult(n, open.size + 1).toFixed(2)}</div></div>
        <div className="p-2"><div className="eyebrow">Gain</div><div className="num text-base text-gain">{fmtF(stake * m)}</div></div>
      </div>
      <div className="space-y-3 rounded-lg border p-3">
        <StakeInput stake={stake} setStake={setStake} disabled={playing} />
        <div className="flex items-center gap-2"><span className="eyebrow w-12">Mines</span>
          <div className="grid flex-1 grid-cols-5 gap-1">{[1, 3, 5, 10, 20].map((k) => <button key={k} disabled={playing} onClick={() => setN(k)} className={cn("press num h-9 rounded-md border text-xs", n === k && "border-primary text-primary")}>{k}</button>)}</div>
        </div>
        {playing ? <ActionButton tone="amber" disabled={!open.size} onClick={() => cash()}>Encaisser {fmtF(stake * m)}</ActionButton> : <ActionButton onClick={start}>Jouer {fmtF(stake)}</ActionButton>}
      </div>
    </div>
  );
}
