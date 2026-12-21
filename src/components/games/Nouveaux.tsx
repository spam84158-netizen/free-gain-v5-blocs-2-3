// Quatre jeux au principe différent : Keno, Carte à gratter, Dragon Tigre, Course de chevaux (retour joueur ≈ 95-96 %).
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { askTopUp } from "@/lib/store";
import { sfx } from "@/lib/sfx";
import { fmtF } from "@/lib/format";
import { cn } from "@/lib/utils";
import { StakeInput, ActionButton, useBet } from "./StakePanel";

const rnd = (n: number) => Math.floor(Math.random() * n);

function useRound(name: string) {
  const { take, pay } = useBet();
  const [stake, setStake] = useState(500);
  /** Prend la mise, tire le résultat (multiplicateur) et paie. */
  const round = (draw: () => number, delay = 0) => {
    if (!take(stake, name)) { askTopUp(); return; }
    const win = Math.floor(stake * draw());
    if (win > 0) pay(win, name);
    window.setTimeout(() => { if (win > 0) { sfx("cash"); toast.success(`Gagné ${fmtF(win)}`); } else { sfx("lose"); toast.error("Perdu"); } }, delay);
  };
  return { stake, setStake, round };
}

function Panel({ children, stake, setStake, label, onPlay }: { children: ReactNode; stake: number; setStake: (n: number) => void; label: string; onPlay: () => void }) {
  return (
    <div className="space-y-3">
      <div className="rounded-xl border bg-card p-4 text-center">{children}</div>
      <div className="space-y-3 rounded-lg border p-3">
        <StakeInput stake={stake} setStake={setStake} />
        <ActionButton onClick={onPlay}>{label} · {fmtF(stake)}</ActionButton>
      </div>
    </div>
  );
}

const choice = (on: boolean) => cn("press rounded-lg border p-2 font-bold", on && "bg-fg-yellow text-ink");

export function Keno() {
  const g = useRound("Keno");
  const [picks, setPicks] = useState<number[]>([]);
  const [drawn, setDrawn] = useState<number[]>([]);
  const play = () => {
    if (picks.length !== 4) { toast("Choisissez 4 numéros"); return; }
    g.round(() => {
      const bag = Array.from({ length: 40 }, (_, i) => i + 1);
      const out = Array.from({ length: 10 }, () => bag.splice(rnd(bag.length), 1)[0]!);
      setDrawn(out);
      return [0, 0, 2, 8, 90][picks.filter((p) => out.includes(p)).length]!;
    });
  };
  return (
    <Panel {...g} label="Tirer" onPlay={play}>
      <p className="eyebrow mb-2">4 numéros · 2 bons x2 · 3 bons x8 · 4 bons x90</p>
      <div className="grid grid-cols-8 gap-1">
        {Array.from({ length: 40 }, (_, i) => i + 1).map((n) => (
          <button key={n} className={cn(choice(picks.includes(n)), "!p-1 text-xs", drawn.includes(n) && "ring-2 ring-fg-green")}
            onClick={() => { setDrawn([]); setPicks((p) => p.includes(n) ? p.filter((x) => x !== n) : p.length < 4 ? [...p, n] : p); }}>{n}</button>
        ))}
      </div>
    </Panel>
  );
}

export function Scratch() {
  const g = useRound("Carte à gratter");
  const [cells, setCells] = useState<string[]>([]);
  const [open, setOpen] = useState<number[]>([]);
  const play = () => g.round(() => {
    const r = Math.random();
    const [mult, win] = r < 0.01 ? [20, "👑"] : r < 0.05 ? [5, "💎"] : r < 0.23 ? [2, "💰"] : r < 0.43 ? [1, "🍀"] : [0, ""];
    // Trois symboles identiques si gagné ; sinon aucun symbole présent plus de deux fois.
    const pool = ["👑", "💎", "💰", "🍀", "⭐"].filter((s) => s !== win).flatMap((s) => [s, s]);
    const all = win ? [win, win, win] : [];
    while (all.length < 9) all.push(pool.splice(rnd(pool.length), 1)[0]!);
    setCells(all.sort(() => Math.random() - 0.5));
    setOpen([]);
    return mult as number;
  });
  return (
    <Panel {...g} label="Nouvelle carte" onPlay={play}>
      <p className="eyebrow mb-2">3 identiques : 🍀 x1 · 💰 x2 · 💎 x5 · 👑 x20 · touchez pour gratter</p>
      <div className="mx-auto grid max-w-64 grid-cols-3 gap-2">
        {Array.from({ length: 9 }, (_, i) => (
          <button key={i} className="press aspect-square rounded-xl border-2 border-[#f5be32] text-4xl font-black text-white" style={{ background: open.includes(i) ? "#faebbe" : "#9696a5" }} onClick={() => setOpen((o) => [...o, i])}>{open.includes(i) ? cells[i] : "?"}</button>
        ))}
      </div>
    </Panel>
  );
}

const CARD = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "V", "D", "R"];

export function DragonTiger() {
  const g = useRound("Dragon Tigre");
  const [side, setSide] = useState<0 | 1>(0);
  const [cards, setCards] = useState<number[]>([]);
  const play = () => g.round(() => {
    const c = [rnd(13), rnd(13)];
    setCards(c);
    if (c[0] === c[1]) return 0.5;
    return (c[0]! > c[1]! ? 0 : 1) === side ? 2 : 0;
  });
  return (
    <Panel {...g} label="Distribuer" onPlay={play}>
      <p className="eyebrow mb-2">La plus forte carte gagne x2 · égalité : moitié rendue</p>
      <div className="grid grid-cols-2 gap-3">
        {["🐉 Dragon", "🐅 Tigre"].map((n, i) => (
          <button key={n} className={cn("press rounded-xl border-4 p-2 font-black", side === i ? "border-[#f5be32]" : "border-transparent")} style={{ background: "#faf6eb", color: i ? "#e17800" : "#be1923" }} onClick={() => setSide(i as 0 | 1)}>
            <div>{n}</div><div className="num py-4 text-5xl">{cards.length ? CARD[cards[i]!] : "?"}</div>
          </button>
        ))}
      </div>
    </Panel>
  );
}

const HORSES = [["Éclair", 0.35, 2.74], ["Baoulé", 0.25, 3.84], ["Harmattan", 0.2, 4.8], ["Lagune", 0.12, 8], ["Surprise", 0.08, 12]] as const;

const COLORS = ["#c81e28", "#1e5ad2", "#e6aa00", "#8232b4", "#e6e6e6"];

export function HorseRace() {
  const g = useRound("Course de chevaux");
  const [mine, setMine] = useState(0);
  const [pos, setPos] = useState([0, 0, 0, 0, 0]);
  const [busy, setBusy] = useState(false);
  const [noPhoto, setNoPhoto] = useState<number[]>([]);
  const play = () => {
    if (busy) return;
    g.round(() => {
      let r = Math.random(), w = 0;
      while (w < HORSES.length - 1 && r >= HORSES[w]![1]) { r -= HORSES[w]![1]; w++; }
      setBusy(true);
      setPos([0, 0, 0, 0, 0]);
      window.setTimeout(() => setPos(HORSES.map((_, i) => (i === w ? 100 : 45 + rnd(45)))), 60);
      window.setTimeout(() => setBusy(false), 2600);
      return w === mine ? HORSES[w]![2] : 0;
    }, 2500);
  };
  return (
    <Panel {...g} label="Départ" onPlay={play}>
      <div className="space-y-1">
        {HORSES.map(([name, , m], i) => (
          <button key={name} onClick={() => !busy && setMine(i)} className={cn("relative block h-20 w-full rounded-lg border-2 text-left text-white", mine === i ? "border-[#f5be32]" : "border-transparent")} style={{ background: "#78522d" }}>
            <span className="absolute left-2 top-1 text-xs font-bold">{i + 1}. {name} · x{m}</span>
            <span className="absolute inset-y-0 right-1 w-2 bg-[repeating-linear-gradient(#fff_0_7px,#000_7px_14px)]" />
            {noPhoto.includes(i) ? (
            <svg viewBox="-35 -10 145 95" className="absolute bottom-0 h-10" style={{ left: `calc(${pos[i]! * 0.75}% + 4px)`, transition: "left 2.4s cubic-bezier(.3,.2,.6,1)" }}>
              <path d="M0 35L55 28L75 5L98 14L108 30L88 30L75 45L70 58H15ZM5 38L-35 30L-20 52Z" fill="#231208" />
              <path d="M16 52L8 80M30 52L38 80M58 52L52 80M72 52L90 80" stroke="#231208" strokeWidth="8" />
              <path d="M25 32L35 4L55 10L45 32Z" fill={COLORS[i]} /><circle cx="52" cy="2" r="10" fill={COLORS[i]} />
            </svg>
            ) : (
              <img src={`/chevaux/${i + 1}.webp`} alt="" onError={() => setNoPhoto((a) => [...a, i])} className={cn("absolute bottom-0 h-16 w-24 object-contain", busy && "fg-galop")} style={{ left: `calc((100% - 6.5rem) * ${pos[i]! / 100} + 4px)`, transition: "left 2.4s cubic-bezier(.3,.2,.6,1)", animationDelay: `-${i * 0.09}s` }} />
            )}
          </button>
        ))}
      </div>
    </Panel>
  );
}
