import { useEffect, useState } from "react";
import { hashStr, seeded, simName } from "@/lib/sim-names";
import { fmtF } from "@/lib/format";
import { cn } from "@/lib/utils";

type Kind = "wd" | "dep";
type Row = { id: string; who: string; amount: number; method: string; at: number };
const METHODS = ["Wave", "MTN MoMo", "Orange Money", "Moov Money"];
const SLOT_MS = 90_000; // un événement fictif toutes les 90 secondes → ~40 par heure et par liste
const WINDOW_MS = 60 * 60_000;

/** Montants : surtout moyens, des petits, et de temps en temps de grosses sommes. Arrondis à 500 F. */
function amountFor(kind: Kind, r: () => number): number {
  const t = r();
  const [lo, hi] = kind === "wd"
    ? (t < 0.3 ? [5000, 15000] : t < 0.7 ? [15000, 60000] : t < 0.92 ? [60000, 200000] : [200000, 600000])
    : (t < 0.3 ? [1000, 6000] : t < 0.7 ? [6000, 40000] : t < 0.92 ? [40000, 150000] : [150000, 500000]);
  const v = lo + Math.pow(r(), 1.4) * (hi - lo);
  return Math.max(lo, Math.round(v / 500) * 500);
}

/**
 * Événements FICTIFS de la dernière heure. Déterministes (créneau de 90 s + type) : tout le monde voit la même
 * liste, elle avance avec le temps, et aucun nom n'apparaît deux fois dans la fenêtre d'une heure.
 */
function build(kind: Kind, now: number): Row[] {
  const last = Math.floor(now / SLOT_MS);
  const first = last - Math.floor(WINDOW_MS / SLOT_MS) + 1;
  const used = new Set<string>();
  const rows: Row[] = [];
  for (let s = first; s <= last; s++) {
    const r = seeded(hashStr(`fg-demo-${kind}-${s}`));
    let who = simName(r);
    for (let tries = 0; used.has(who) && tries < 20; tries++) who = simName(r);
    used.add(who);
    const at = s * SLOT_MS + Math.floor(r() * SLOT_MS);
    if (at > now) continue;
    rows.push({ id: `EX-${(hashStr(`id-${kind}-${s}`) % 90000) + 10000}`, who, amount: amountFor(kind, r), method: METHODS[Math.floor(r() * METHODS.length)]!, at });
  }
  return rows.reverse();
}

/**
 * Historique de dépôts et de retraits FICTIF, à but de démonstration : le bandeau et chaque ligne portent la mention « fictif ».
 * Ces lignes ne correspondent à aucun paiement réel.
 */
export function DemoActivity() {
  const [kind, setKind] = useState<Kind>("wd");
  const [rows, setRows] = useState<Row[]>([]);
  const [all, setAll] = useState(false);
  useEffect(() => {
    const tick = () => setRows(build(kind, Date.now()));
    tick();
    const t = setInterval(tick, 30_000);
    return () => clearInterval(t);
  }, [kind]);
  if (!rows.length) return null;
  const shown = all ? rows : rows.slice(0, 10);
  const total = rows.reduce((a, r) => a + r.amount, 0);
  return (
    <section className="mx-3 mt-3 overflow-hidden rounded-xl border bg-card">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <span className="eyebrow">Activité récente</span>
        <span className="rounded-full border border-amber/40 bg-amber/10 px-2 py-0.5 text-[10px] font-semibold text-amber">Exemples fictifs</span>
      </div>
      <div className="grid grid-cols-2 gap-1 p-2 text-xs">
        {([["wd", "Retraits"], ["dep", "Dépôts"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => { setKind(k); setAll(false); }} className={cn("press rounded-lg py-1.5", kind === k ? "bg-foreground font-semibold text-background" : "border text-muted-foreground")}>{l}</button>
        ))}
      </div>
      <div className="px-3 pb-1 text-[11px] text-muted-foreground">Dernière heure : <span className="num font-semibold text-foreground">{rows.length}</span> {kind === "wd" ? "retraits" : "dépôts"} · <span className="num font-semibold text-foreground">{fmtF(total)}</span> (fictifs)</div>
      {shown.map((r) => (
        <div key={r.id + r.at} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t px-3 py-2 text-xs">
          <div className="min-w-0">
            <div className="truncate font-medium">{r.who}</div>
            <div className="truncate text-[10px] text-muted-foreground">{r.method} · {new Date(r.at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} · {r.id} · <span className="font-semibold">fictif</span></div>
          </div>
          <div className="text-right"><div className={cn("num font-semibold", r.amount >= 100000 && "text-amber")}>{kind === "wd" ? "−" : "+"}{fmtF(r.amount)}</div><span className="rounded-full bg-gain/15 px-2 py-0.5 text-[10px] font-semibold text-gain">{kind === "wd" ? "Payé" : "Crédité"}</span></div>
        </div>
      ))}
      {rows.length > 10 && <button onClick={() => setAll(!all)} className="press w-full border-t py-2 text-xs text-primary">{all ? "Réduire" : `Voir les ${rows.length} de la dernière heure`}</button>}
      <p className="border-t px-3 py-2 text-[10px] text-muted-foreground">Joueurs, montants et heures imaginaires, affichés pour illustrer l'écran. Votre historique réel se trouve dans « Mes demandes » ci-dessous.</p>
    </section>
  );
}
