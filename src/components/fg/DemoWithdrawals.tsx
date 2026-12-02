import { useEffect, useState } from "react";
import { SIM_POOL, hashStr, seeded } from "@/lib/sim-names";
import { fmtF } from "@/lib/format";

type Row = { id: string; who: string; amount: number; method: string; at: string; status: "Payé" };
const METHODS = ["Wave", "MTN MoMo", "Orange Money", "Moov Money"];
const AMOUNTS = [5000, 5500, 6000, 7500, 8000, 10000, 12500, 15000, 20000, 25000, 30000, 45000, 60000];

/** Exemples de retraits : générés de façon déterministe pour la journée, sans lien avec de vrais paiements. */
function build(day: string, count: number): Row[] {
  const r = seeded(hashStr(`fg-demo-wd-${day}`));
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)]!;
  const now = new Date();
  let minutesAgo = 3 + Math.floor(r() * 10);
  return Array.from({ length: count }, (_, i) => {
    const t = new Date(now.getTime() - minutesAgo * 60_000);
    minutesAgo += 9 + Math.floor(r() * 40);
    return {
      id: `EX-${String(Math.floor(r() * 90000) + 10000)}`,
      who: SIM_POOL[(hashStr(day) + i * 7) % SIM_POOL.length]!,
      amount: pick(AMOUNTS), method: pick(METHODS), status: "Payé" as const,
      at: t.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
    };
  });
}

/**
 * Historique de retraits FICTIF, à but de démonstration : chaque ligne porte la mention « fictif »
 * et le bandeau le rappelle. Ces lignes ne correspondent à aucun paiement réel.
 */
export function DemoWithdrawals({ count = 6 }: { count?: number }) {
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => { setRows(build(new Date().toDateString(), count)); }, [count]);
  if (!rows.length) return null;
  return (
    <section className="mx-3 mt-3 overflow-hidden rounded-xl border bg-card">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <span className="eyebrow">Retraits récents</span>
        <span className="rounded-full border border-amber/40 bg-amber/10 px-2 py-0.5 text-[10px] font-semibold text-amber">Exemples fictifs</span>
      </div>
      {rows.map((r) => (
        <div key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b px-3 py-2 text-xs last:border-0">
          <div className="min-w-0">
            <div className="truncate font-medium">{r.who}</div>
            <div className="truncate text-[10px] text-muted-foreground">{r.method} · {r.at} · {r.id} · <span className="font-semibold">fictif</span></div>
          </div>
          <div className="text-right"><div className="num font-semibold">{fmtF(r.amount)}</div><span className="rounded-full bg-gain/15 px-2 py-0.5 text-[10px] font-semibold text-gain">{r.status}</span></div>
        </div>
      ))}
      <p className="px-3 py-2 text-[10px] text-muted-foreground">Joueurs et montants imaginaires, affichés pour illustrer l'écran. Votre propre historique réel se trouve dans « Mes demandes » ci-dessous.</p>
    </section>
  );
}
