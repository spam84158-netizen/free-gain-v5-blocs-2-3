import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { useState } from "react";
import { Gift, CalendarCheck, Percent, Trophy, Target, Check } from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtF } from "@/lib/format";

export const Route = createFileRoute("/promos")({
  head: () => ({ meta: [
    { title: "Promotions & missions — Free Gain" },
    { name: "description", content: "Bonus de bienvenue, bonus quotidien, cashback, missions et niveaux de fidélité." },
    { property: "og:title", content: "Promotions Free Gain" },
    { property: "og:description", content: "Bonus, missions et fidélité." },
  ] }),
  component: Promos,
});

const promos = [
  { icon: Gift, t: "Bonus de bienvenue 100 %", d: "Jusqu'à 100 000 F. Mise x5 en combinés cote ≥ 1.40.", p: 20, tone: "text-primary" },
  { icon: Percent, t: "Cashback hebdo 10 %", d: "Sur vos pertes nettes casino du lundi au dimanche.", p: 55, tone: "text-amber" },
  { icon: Trophy, t: "Crash Masters", d: "Tournoi : meilleur multiplicateur de la semaine.", p: 70, tone: "text-sky" },
];
const missions = [
  { t: "Placer 3 paris aujourd'hui", r: 300 }, { t: "Jouer 10 tours de Mines", r: 200 }, { t: "Encaisser à x2 sur Free Plane", r: 500 },
];

function Promos() {
  const { credit } = useStore();
  const [done, setDone] = useState<number[]>([]);
  const [daily, setDaily] = useState(false);
  return (
    <div className="fg-content-page">
      <section className="flex items-center gap-3 border-b p-4">
        <CalendarCheck className="size-8 text-primary" strokeWidth={1.5} />
        <div className="flex-1"><div className="font-semibold">Bonus quotidien</div><div className="text-xs text-muted-foreground">Revenez chaque jour, la récompense augmente.</div></div>
        <button disabled={daily} onClick={() => { credit(250, "Bonus quotidien", "bonus"); setDaily(true); toast.success("+250 F"); }} className="press h-10 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-40">{daily ? "Reçu" : "+250 F"}</button>
      </section>
      <div className="space-y-3 p-3">
        {promos.map((x) => (
          <div key={x.t} className="crossmarks rounded-lg border bg-card p-4">
            <div className="flex items-start gap-3"><x.icon className={`size-6 ${x.tone}`} strokeWidth={1.5} />
              <div className="flex-1"><div className="font-semibold">{x.t}</div><div className="text-xs text-muted-foreground">{x.d}</div></div></div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${x.p}%` }} /></div>
            <div className="mt-1 flex justify-between text-[11px] text-muted-foreground"><span>Progression {x.p} %</span><span>Fin le 30/11</span></div>
          </div>
        ))}
      </div>
      <div className="eyebrow border-y px-4 py-3">Missions du jour</div>
      {missions.map((m, i) => (
        <div key={m.t} className="flex items-center gap-3 border-b px-4 py-3 text-sm">
          <Target className="size-4 text-muted-foreground" /><span className="flex-1">{m.t}</span>
          <button disabled={done.includes(i)} onClick={() => { credit(m.r, `Mission : ${m.t}`, "bonus"); setDone([...done, i]); }} className="press num h-8 rounded-md border px-3 text-xs disabled:text-gain">{done.includes(i) ? <Check className="size-4" /> : `+${fmtF(m.r)}`}</button>
        </div>
      ))}
      <Link to="/referral" className="m-3 block rounded-lg border p-4 text-sm">Parrainage → <span className="text-primary">1 000 F par ami</span></Link>
    </div>
  );
}
