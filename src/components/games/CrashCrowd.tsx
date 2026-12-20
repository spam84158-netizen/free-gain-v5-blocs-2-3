import { memo, useEffect, useReducer, useRef, useState } from "react";
import { fmtF } from "@/lib/format";
import { grossWin } from "@/lib/rules";
import { cn } from "@/lib/utils";
import { useSettings } from "@/lib/settings";

/** Flux « en direct » du jeu d'avion : des joueurs fictifs qui misent, s'arrêtent à une cote ou perdent au crash. */
type Row = { id: number; name: string; stake: number; target: number; st: "bet" | "out" | "lost"; at?: number };

const NAMES = ["Koffi", "Aïcha", "Moussa", "Fatou", "Yao", "Awa", "Ibrahim", "Mariam", "Kader", "Nadia", "Serge", "Aminata", "Didier", "Rokia", "Jean", "Estelle", "Ousmane", "Ange", "Brice", "Salif", "Edwige", "Hervé", "Binta", "Yannick", "Sali", "Wilfried", "Carine", "Dramane", "Prisca", "Landry"];
const STAKES = [100, 100, 200, 200, 300, 500, 500, 500, 1000, 1000, 1000, 1500, 2000, 2000, 3000, 5000, 5000, 10000, 20000, 50000];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]!;
const MAX_ROWS = 45;

let seq = 0;
function makeRow(): Row {
  const n = pick(NAMES);
  const name = `${n.slice(0, 2)}***${String(Math.floor(Math.random() * 90) + 10)}`;
  // Cote d'arrêt : même loi qu'un vrai tirage, certains joueurs n'encaissent jamais.
  const u = Math.random();
  const target = u < 0.18 ? Infinity : Math.min(60, Math.max(1.05, Math.floor((0.96 / (1 - Math.random())) * 100) / 100));
  return { id: ++seq, name, stake: pick(STAKES), target, st: "bet" };
}

function CrashCrowdImpl({ phase, mult }: { phase: "wait" | "fly" | "crash"; mult: number }) {
  const showTag = useSettings().comments.show_fiction_labels === true;
  const rows = useRef<Row[]>([]);
  const [, bump] = useReducer((x: number) => x + 1, 0);
  const [online, setOnline] = useState(() => 2400 + Math.floor(Math.random() * 1800));

  // Le nombre de joueurs en ligne bouge à chaque seconde.
  useEffect(() => {
    const t = setInterval(() => setOnline((o) => Math.max(900, Math.min(9000, o + Math.floor((Math.random() - 0.48) * 90)))), 1000);
    return () => clearInterval(t);
  }, []);

  // Nouveau tour : la liste repart de zéro et se remplit de nouveaux joueurs en quelques secondes.
  useEffect(() => {
    if (phase !== "wait") return;
    rows.current = [];
    bump();
    const t = setInterval(() => {
      if (rows.current.length >= MAX_ROWS) return;
      const add = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < add; i++) rows.current.push(makeRow());
      bump();
    }, 350);
    return () => clearInterval(t);
  }, [phase]);

  // En vol : chacun s'arrête à sa cote. Au crash : ceux encore en vol perdent à la cote du crash.
  useEffect(() => {
    let changed = false;
    if (phase === "fly") {
      for (const r of rows.current) if (r.st === "bet" && r.target <= mult) { r.st = "out"; r.at = r.target; changed = true; }
    } else if (phase === "crash") {
      for (const r of rows.current) if (r.st === "bet") { r.st = "lost"; r.at = mult; changed = true; }
    }
    if (changed) bump();
  }, [mult, phase]);

  const list = rows.current.slice().reverse();
  return (
    <div className="rounded-lg border p-2 text-[11px]">
      <div className="mb-1 flex items-center justify-between">
        <span className="eyebrow flex items-center gap-1">En direct {showTag && <span className="text-[9px] font-normal normal-case opacity-40">fictif</span>}</span>
        <span className="num flex items-center gap-1 text-muted-foreground"><span className="size-1.5 animate-pulse rounded-full bg-gain" />{online.toLocaleString("fr-FR")} en ligne</span>
      </div>
      <div className="max-h-40 space-y-0.5 overflow-y-auto">
        {list.map((r) => (
          <div key={r.id} className={cn("grid grid-cols-[1fr_auto_auto] items-center gap-2 rounded px-1.5 py-0.5", r.st === "out" && "bg-gain/10", r.st === "lost" && "bg-loss/10")}>
            <span className="truncate">{r.name}</span>
            <span className="num text-muted-foreground">{fmtF(r.stake)}</span>
            <span className={cn("num min-w-24 text-right", r.st === "out" && "text-gain", r.st === "lost" && "text-loss", r.st === "bet" && "text-muted-foreground")}>
              {r.st === "out" ? `Arrêté x${r.at!.toFixed(2)} · +${fmtF(grossWin(r.stake, r.at!))}` : r.st === "lost" ? `Perdu x${r.at!.toFixed(2)}` : phase === "wait" ? "Mise placée" : "En vol…"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
export const CrashCrowd = memo(CrashCrowdImpl);
