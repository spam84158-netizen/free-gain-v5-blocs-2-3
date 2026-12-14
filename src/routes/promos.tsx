import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { useState } from "react";
import { Gift, CalendarCheck, Percent, Trophy, Target, Check, ArrowUpRight, Users } from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { SectionHead } from "@/components/fg/SectionHead";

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
  { icon: Gift, t: "Bonus de bienvenue 100 %", d: "Jusqu'à 100 000 F. Mise x5 en combinés cote ≥ 1.40.", p: 20 },
  { icon: Percent, t: "Cashback hebdo 10 %", d: "Sur vos pertes nettes casino du lundi au dimanche.", p: 55 },
  { icon: Trophy, t: "Crash Masters", d: "Tournoi : meilleur multiplicateur de la semaine.", p: 70 },
];
const missions = [
  { t: "Placer 3 paris aujourd'hui", r: 300 },
  { t: "Jouer 10 tours de Mines", r: 200 },
  { t: "Encaisser à x2 sur Free Plane", r: 500 },
];

function PromotionCard({ promo }: { promo: (typeof promos)[number] }) {
  const Icon = promo.icon;
  return (
    <article className="ink-card flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="flex size-12 items-center justify-center rounded-full border-2 border-edge bg-fg-yellow text-ink">
          <Icon className="size-6" strokeWidth={2} />
        </span>
        <span className="num rounded-full border-2 border-edge px-3 py-1 text-xs font-bold">
          {promo.p} %
        </span>
      </div>
      <h3 className="mt-4 font-display text-lg font-extrabold leading-tight">{promo.t}</h3>
      <p className="mb-5 mt-2 text-sm leading-relaxed text-muted-foreground">{promo.d}</p>
      <div className="mt-auto">
        <div
          role="progressbar"
          aria-label={`Progression : ${promo.t}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={promo.p}
          className="h-4 overflow-hidden rounded-full border-2 border-edge bg-muted"
        >
          <div className="h-full rounded-full bg-fg-yellow" style={{ width: `${promo.p}%` }} />
        </div>
        <div className="mt-2 flex justify-between gap-2 text-[11px] text-muted-foreground">
          <span>Progression <span className="num">{promo.p} %</span></span>
          <span>Fin le <span className="num">30/11</span></span>
        </div>
      </div>
    </article>
  );
}

function Promos() {
  const { credit } = useStore();
  const [done, setDone] = useState<number[]>([]);
  const [daily, setDaily] = useState(false);

  return (
    <div className="fg-content-page fg-stagger space-y-7 px-4 pb-10 pt-4">
      <header>
        <div className="eyebrow mb-1">Les petits plus Free Gain</div>
        <h1 className="font-display font-extrabold">Promos & missions</h1>
      </header>

      <section
        className="crossmarks rounded-[28px] border-2 border-edge bg-fg-yellow p-5 text-ink"
        style={{ boxShadow: "0 5px 0 var(--edge-shadow)" }}
        aria-labelledby="daily-bonus-title"
      >
        <div className="flex items-center gap-2">
          <CalendarCheck className="size-5" />
          <span className="eyebrow">Votre rendez-vous du jour</span>
        </div>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-sm">
            <h2 id="daily-bonus-title" className="font-display text-3xl font-extrabold tracking-tight">Bonus quotidien</h2>
            <p className="mt-2 text-sm leading-relaxed">Revenez chaque jour, la récompense augmente.</p>
          </div>
          <button
            type="button"
            disabled={daily}
            onClick={() => {
              credit(250, "Bonus quotidien", "bonus");
              setDaily(true);
              toast.success("+250 F");
            }}
            className="ink-btn min-w-36 bg-ink text-cream disabled:cursor-not-allowed disabled:opacity-50"
          >
            {daily ? <><Check className="size-5" />Reçu</> : <><Gift className="size-5" /><span className="num">+250 F</span></>}
          </button>
        </div>
      </section>

      <section aria-label="Promotions en cours">
        <SectionHead eyebrow="À ne pas manquer" title="Vos offres du moment" />
        <div className="grid gap-4 pt-2 md:grid-cols-3">
          {promos.map((promo) => <PromotionCard key={promo.t} promo={promo} />)}
        </div>
      </section>

      <section aria-label="Missions du jour">
        <SectionHead
          eyebrow="Un défi, une récompense"
          title="Missions du jour"
          right={<span className="num ink-chip bg-cream px-3 py-1 text-xs font-bold text-ink">{done.length}/{missions.length}</span>}
        />
        <div className="ink-card mt-2 overflow-hidden">
          {missions.map((mission, i) => {
            const completed = done.includes(i);
            return (
              <div key={mission.t} className={`flex items-center gap-3 p-4 ${i ? "border-t-2 border-edge" : ""}`}>
                <span className={`flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-edge text-ink ${completed ? "bg-fg-green" : "bg-cream"}`}>
                  {completed ? <Check className="size-4" /> : <Target className="size-4" />}
                </span>
                <span className="min-w-0 flex-1 text-sm font-semibold leading-snug">{mission.t}</span>
                <button
                  type="button"
                  disabled={completed}
                  aria-label={completed ? `Récompense reçue : ${mission.t}` : `Recevoir ${fmtF(mission.r)} : ${mission.t}`}
                  onClick={() => {
                    credit(mission.r, `Mission : ${mission.t}`, "bonus");
                    setDone([...done, i]);
                  }}
                  className="press num flex min-h-11 shrink-0 items-center justify-center gap-1 rounded-full border-2 border-edge bg-fg-yellow px-3 text-xs font-bold text-ink disabled:cursor-not-allowed disabled:bg-fg-green"
                >
                  {completed ? <Check className="size-4" /> : `+${fmtF(mission.r)}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <Link to="/referral" className="ink-card press flex items-center gap-3 p-5">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-fg-yellow text-ink">
          <Users className="size-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="eyebrow block">Encore mieux à plusieurs</span>
          <span className="mt-1 block font-display text-lg font-extrabold">Parrainage</span>
          <span className="text-sm text-muted-foreground"><span className="num font-bold">1 000 F</span> par ami</span>
        </span>
        <ArrowUpRight className="size-6 shrink-0" />
      </Link>
    </div>
  );
}
