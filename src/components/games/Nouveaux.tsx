// Quatre jeux au principe différent : Keno, Carte à gratter, Dragon Tigre, Course de chevaux (retour joueur ≈ 95-96 %).
import { useState, type ReactNode, useEffect, useRef } from "react";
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
    // Le gain est crédité à la fin de l'animation (ou si la page se ferme avant).
    let done = false;
    const settle = () => {
      if (done) return;
      done = true;
      window.removeEventListener("pagehide", settle);
      if (win > 0) { pay(win, name); sfx("cash"); toast.success(`Gagné ${fmtF(win)}`); } else { sfx("lose"); toast.error("Perdu"); }
    };
    window.addEventListener("pagehide", settle);
    window.setTimeout(settle, delay);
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

const HORSES = [["Éclair", 0.4, 2.4, "#c81e28"], ["Baoulé", 0.3, 3.2, "#1e5ad2"], ["Harmattan", 0.2, 4.8, "#e6aa00"], ["Lagune", 0.1, 9.6, "#8232b4"]] as const;
const TIMES = [60000, 75000, 90000]; // durée pour 1, 2, 3 tours
const PX = 0.3; // défilement en pixels par milliseconde

function Horse({ n, run, delay = 0, className }: { n: number; run: boolean; delay?: number; className: string }) {
  return <div role="img" aria-label={`Cheval ${n}`} className={cn("aspect-[240/193] bg-no-repeat", className)} style={{ backgroundImage: `url(/chevaux/jockey-${n}.webp)`, backgroundSize: "1200% 100%", animation: run ? `fg-course .53s steps(12, jump-none) -${delay}s infinite` : "none" }} />;
}

export function HorseRace() {
  const g = useRound("Course de chevaux");
  const [mine, setMine] = useState(0);
  const [laps, setLaps] = useState(1);
  const [pos, setPos] = useState([0, 0, 0, 0]);
  const [busy, setBusy] = useState(false);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const hoof = (ac: AudioContext) => [0, 0.09, 0.18].forEach((d) => {
    const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime + d;
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.07);
    v.gain.setValueAtTime(0.35, t); v.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    o.connect(v).connect(ac.destination); o.start(t); o.stop(t + 0.09);
  });
  const play = () => {
    if (busy) return;
    const time = TIMES[laps - 1]!, total = time * PX;
    g.round(() => {
      let r = Math.random(), w = 0;
      while (w < HORSES.length - 1 && r >= HORSES[w]![1]) { r -= HORSES[w]![1]; w++; }
      setBusy(true);
      // Retard à l'arrivée : 0 pour le gagnant, quelques longueurs pour les autres.
      const gap = HORSES.map((_, i) => (i === w ? 0 : 25 + Math.random() * 55));
      const phase = HORSES.map(() => Math.random() * 6);
      const ac = new AudioContext();
      const t0 = performance.now();
      let beat = 0;
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / time);
        // Les chevaux se dépassent sans arrêt, puis l'écart final se creuse au sprint.
        const t = (k * time) / 1000, fight = Math.pow(Math.sin(Math.PI * k), 0.3);
        setPos(gap.map((g, i) => Math.max(0, total * k + fight * (50 * Math.sin(t * 0.7 + phase[i]!) + 25 * Math.sin(t * 1.9 + phase[i]! * 2)) - g * Math.pow(k, 12))));
        if (now - beat > 380) { beat = now; hoof(ac); }
        if (k < 1) frame.current = requestAnimationFrame(step);
        else { setBusy(false); void ac.close(); }
      };
      frame.current = requestAnimationFrame(step);
      return w === mine ? HORSES[w]![2] : 0;
    }, time);
  };
  const lead = Math.max(...pos), total = TIMES[laps - 1]! * PX;
  const first = pos.indexOf(lead);
  return (
    <Panel {...g} label={busy ? "Course en cours" : "Départ"} onPlay={play}>
      <div className="mb-2 grid grid-cols-4 gap-1">
        {HORSES.map(([name, , m, c], i) => (
          <button key={name} disabled={busy} onClick={() => setMine(i)} className={cn("press rounded-lg border-2 p-1 text-xs font-bold", mine === i ? "border-[#f5be32]" : "border-transparent")}>
            <span className="mx-auto flex size-7 items-center justify-center rounded-full text-white" style={{ background: c }}>{i + 1}</span>
            {name}<br />x{m}
          </button>
        ))}
      </div>
      <Horse n={mine + 1} className="mx-auto w-40" run />
      <div className="my-2 grid grid-cols-3 gap-1">
        {[1, 2, 3].map((n) => <button key={n} disabled={busy} onClick={() => { setLaps(n); setPos([0, 0, 0, 0]); }} className={choice(laps === n)}>{n} tour{n > 1 ? "s" : ""} · {TIMES[n - 1]! / 1000}s</button>)}
      </div>
      <p className="text-xs font-bold">Tour {Math.min(laps, 1 + Math.floor((lead / total) * laps))}/{laps}{lead > 0 && ` · En tête : n°${first + 1} ${HORSES[first]![0]}`}{lead > total * 0.85 && busy && " · SPRINT FINAL !"}</p>
      <div className="h-14 rounded-t-lg" style={{ background: "radial-gradient(circle,#f0ad4e 2px,transparent 3px) 0 0/13px 11px, radial-gradient(circle,#eee 2px,transparent 3px) 6px 5px/17px 13px, #14213d", backgroundPositionX: -lead * 0.3 }} />
      <div className="relative h-[22rem] overflow-hidden rounded-b-lg" style={{ background: "repeating-linear-gradient(90deg,#9a6b3f 0 40px,#8c5f36 40px 80px)", backgroundPositionX: -lead }}>
        <div className="absolute inset-x-0 top-0 h-3" style={{ background: "repeating-linear-gradient(90deg,#fff 0 6px,#2f7a4e 6px 60px)", backgroundPositionX: -lead }} />
        <div className="absolute inset-y-0 w-3 bg-[repeating-linear-gradient(#fff_0_8px,#000_8px_16px)]" style={{ left: `calc(75% + ${total - lead}px)` }} />
        {HORSES.map(([name, , , c], i) => (
          <div key={name} className="absolute h-20 w-24 drop-shadow-[0_5px_2px_rgba(0,0,0,.4)]" style={{ top: 14 + i * 76, scale: `${0.86 + i * 0.08}`, zIndex: i, left: `calc(75% - 6rem - ${lead - pos[i]!}px)` }}>
            <Horse n={i + 1} className="w-full" run={busy} delay={i * 0.13} />
            <span className="absolute -left-4 top-5 flex size-5 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ background: c }}>{i + 1}</span>
          </div>
        ))}
      </div>
      <p className="mt-1 text-[10px] opacity-60">Animation : @green_screen1</p>
    </Panel>
  );
}
