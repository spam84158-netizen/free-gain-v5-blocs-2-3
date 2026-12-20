import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { useAuth } from "@/lib/auth";
import { Gift, Percent, Trophy, Target, Check, ArrowUpRight, Users } from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { SectionHead } from "@/components/fg/SectionHead";

export const Route = createFileRoute("/promos")({
  head: () => ({ meta: [
    { title: "Promotions & missions — Christmas Free Gain" },
    { name: "description", content: "Bonus de 1er dépôt, cashback, missions et parrainage." },
    { property: "og:title", content: "Promotions Christmas Free Gain" },
    { property: "og:description", content: "Bonus, missions et fidélité." },
  ] }),
  component: Promos,
});

const promos = [
  { icon: Gift, t: "Bonus de 1er dépôt 200 %", d: "15 % du dépôt dès 5 000 F, compte vérifié avec pièce d'identité.", p: 20 },
  { icon: Percent, t: "Cashback hebdo 10 %", d: "Sur vos pertes nettes casino du lundi au dimanche.", p: 55 },
  { icon: Trophy, t: "Crash Masters", d: "Tournoi : meilleur multiplicateur de la semaine.", p: 70 },
];
const missions = [
  { id: "bets3", t: "Placer 3 paris aujourd'hui", r: 100 },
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
  const { session } = useAuth();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string[]>([]);

  const claim = async (id: string, t: string) => {
    if (!session) { toast("Connectez-vous pour continuer"); return; }
    setBusy(true);
    const { data, error } = await supabase.rpc("claim_mission", { _m: id });
    setBusy(false);
    if (error) { toast.error("Réessayez dans un instant."); return; }
    const n = Number(data ?? 0);
    if (n > 0) { setDone((d) => [...d, id]); credit(n, `Mission : ${t}`, "bonus"); toast.success(`+${fmtF(n)} ajoutés à votre solde bonus`); }
    else toast("Mission non terminée", { description: "Déjà récupérée récemment, ou pas encore accomplie. Une fois tous les 3 jours." });
  };

  return (
    <div className="fg-content-page fg-stagger space-y-7 px-4 pb-10 pt-4">
      <header>
        <div className="eyebrow mb-1">Les petits plus Christmas Free Gain</div>
        <h1 className="font-display font-extrabold">Promos & missions</h1>
      </header>

      <section aria-label="Promotions en cours">
        <SectionHead eyebrow="À ne pas manquer" title="Vos offres du moment" />
        <div className="grid gap-4 pt-2 md:grid-cols-3">
          {promos.map((promo) => <PromotionCard key={promo.t} promo={promo} />)}
        </div>
      </section>

      <section aria-label="Missions">
        <SectionHead eyebrow="Un défi, une récompense" title="Missions"
          right={<span className="num ink-chip bg-cream px-3 py-1 text-xs font-bold text-ink">{done.length}/{missions.length}</span>} />
        <div className="ink-card mt-2 overflow-hidden">
          {missions.map((m, i) => {
            const ok = done.includes(m.id);
            return (
              <div key={m.id} className={`flex items-center gap-3 p-4 ${i ? "border-t-2 border-edge" : ""}`}>
                <span className={`flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-edge text-ink ${ok ? "bg-fg-green" : "bg-cream"}`}>
                  {ok ? <Check className="size-4" /> : <Target className="size-4" />}
                </span>
                <span className="min-w-0 flex-1 text-sm font-semibold leading-snug">
                  {m.t}
                  <span className="block text-xs font-normal text-muted-foreground">Une fois tous les 3 jours</span>
                </span>
                <button type="button" disabled={busy || ok} onClick={() => void claim(m.id, m.t)}
                  className="press num flex min-h-11 shrink-0 items-center justify-center gap-1 rounded-full border-2 border-edge bg-fg-yellow px-3 text-xs font-bold text-ink disabled:cursor-not-allowed disabled:bg-fg-green">
                  {ok ? <Check className="size-4" /> : `+${fmtF(m.r)}`}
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
