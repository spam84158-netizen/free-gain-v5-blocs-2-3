import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Gift } from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { DAILY_PRIZES } from "@/lib/rules";
import { Quiz } from "@/components/fg/Quiz";

export const Route = createFileRoute("/daily")({
  head: () => ({ meta: [
    { title: "Gains du jour — Free Gain" },
    { name: "description", content: "Roue gratuite quotidienne et quiz foot avec côtes." },
    { property: "og:title", content: "Gains du jour — Free Gain" },
    { property: "og:description", content: "Une roue gratuite chaque jour et un quiz foot avec côtes." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Daily,
});

function DailyWheel({ rot }: { rot: number }) {
  const seg = 360 / DAILY_PRIZES.length;

  return (
    <div className="relative mx-auto size-64 max-w-full rounded-full border-2 border-edge bg-cream p-3 shadow-card">
      <div className="relative size-full">
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-0 z-20 -translate-x-1/2 border-x-8 border-t-[14px] border-x-transparent border-t-ink"
        />
        <div
          className="size-full rounded-full border-[6px] border-edge"
          style={{
            transform: `rotate(${rot}deg)`,
            transition: "transform 3s cubic-bezier(0.23,1,0.32,1)",
            background: `conic-gradient(${DAILY_PRIZES.map((_, i) => `${["var(--fg-yellow)", "var(--cream)", "var(--fg-amber)", "var(--cream)", "var(--fg-yellow)", "var(--cream)"][i % 6]} ${i * seg}deg ${(i + 1) * seg}deg`).join(",")})`,
          }}
        >
          {DAILY_PRIZES.map((p, i) => (
            <span
              key={i}
              className="num absolute left-1/2 top-1/2 text-[12px] font-black text-ink"
              style={{
                transform: `rotate(${i * seg + seg / 2}deg) translateY(-90px) translateX(-50%)`,
                transformOrigin: "0 0",
              }}
            >
              {p}
            </span>
          ))}
        </div>
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[3px] border-edge bg-cream text-ink shadow-card"
        >
          <Gift className="size-6" strokeWidth={2.5} />
        </span>
      </div>
    </div>
  );
}

function Daily() {
  const { lastSpin, set, addBonus, spins, battery, hasDeposit, deposited } = useStore();
  const [today, setToday] = useState("");
  useEffect(() => setToday(new Date().toDateString()), []);

  const [rot, setRot] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const spun = today !== "" && lastSpin === today;
  // Les tours bonus ne fonctionnent que si la batterie n'est pas vide.
  const bonusUsable = spins > 0 && battery > 0;
  const canSpin = !spun || bonusUsable;
  const seg = 360 / DAILY_PRIZES.length;

  const spin = () => {
    if (!hasDeposit && deposited <= 0) {
      toast.error("Rechargez d'abord", {
        description: "La roue s'active après votre première recharge validée.",
      });
      return;
    }
    if (!canSpin || spinning || today === "") return;
    const useExtra = spun;
    const i = Math.floor(Math.random() * DAILY_PRIZES.length);
    setSpinning(true);
    setRot((r) => r + 360 * 5 + (360 - i * seg - seg / 2) - (r % 360));
    setTimeout(() => {
      const p = DAILY_PRIZES[i]!;
      addBonus(p, "Roue du jour");
      set(useExtra ? { spins: Math.max(0, spins - 1) } : { lastSpin: today });
      setSpinning(false);
      toast.success(`🎁 Vous gagnez ${fmtF(p)} de bonus`);
    }, 3200);
  };

  return (
    <div className="fg-content-page fg-stagger space-y-6 px-4 pb-10 pt-4">
      <header
        className="relative overflow-hidden rounded-[28px] border-2 border-edge bg-ink p-5 text-cream sm:p-6"
        style={{ boxShadow: "0 6px 0 var(--fg-yellow)" }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="eyebrow text-fg-yellow">Le rendez-vous quotidien</div>
            <h1 className="mt-2 font-display font-extrabold">Gains du jour</h1>
          </div>
          <span className="flex size-12 shrink-0 rotate-6 items-center justify-center rounded-full border-2 border-cream bg-fg-yellow text-ink sm:size-14">
            <Gift className="size-6" />
          </span>
        </div>
        <p className="mt-4 max-w-xl text-sm leading-relaxed opacity-80">
          Revenez chaque jour pour la roue gratuite, et tentez le quiz foot :
          chaque bonne réponse multiplie votre mise par la côte.
        </p>
        <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-cream/30 px-3 py-1.5 text-xs font-semibold">
          <span className="size-2 rounded-full bg-fg-yellow" />
          Un nouveau jour, une nouvelle chance
        </div>
      </header>

      <section
        className="ink-card crossmarks overflow-hidden"
        aria-labelledby="daily-wheel-title"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-edge p-4 sm:p-5">
          <div>
            <div className="eyebrow">À vous de jouer</div>
            <h2 id="daily-wheel-title" className="mt-1 font-display text-2xl font-extrabold">
              Roue gratuite
            </h2>
          </div>
          <span className="ink-chip bg-cream px-3 py-1.5 text-xs font-bold">
            <span className="num">1</span> gratuit / jour
          </span>
        </div>

        <div className="p-4 sm:p-6">
          <div className="grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-8">
            <div className="py-3">
              <DailyWheel rot={rot} />
              <p className="mt-5 text-center text-xs font-semibold text-muted-foreground">
                Les montants de la roue sont en F CFA.
              </p>
            </div>

            <div className="min-w-0">
              <div className="rounded-2xl border-2 border-edge bg-cream p-4">
                <div className="eyebrow">Vos chances du jour</div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-sm font-bold">Tours bonus</span>
                  <span className="num flex min-w-11 items-center justify-center rounded-full border-2 border-edge bg-fg-yellow px-3 py-1 text-lg font-bold">
                    {spins}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-3 border-t-2 border-edge/10 pt-3">
                  <span className="text-sm font-bold">Tour quotidien</span>
                  <span className="text-xs font-semibold text-muted-foreground">
                    {spun ? "Déjà utilisé" : "1 gratuit / jour"}
                  </span>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                Chaque recharge de batterie (dépôt dès <span className="num">500 F</span>)
                offre des tours bonus, utilisables tant que la batterie n'est pas vide.
              </p>

              <button
                onClick={spin}
                disabled={!canSpin || spinning}
                className="ink-btn mt-5 !h-auto min-h-12 w-full bg-fg-yellow px-4 py-3 text-center text-ink disabled:opacity-40"
              >
                <span aria-live="polite">
                  {spinning
                    ? "La roue tourne…"
                    : !spun
                      ? "Tourner gratuitement"
                      : bonusUsable
                        ? <>Utiliser un tour bonus (<span className="num">{spins}</span>)</>
                        : spins > 0
                          ? "Batterie vide : rechargez (dépôt dès 500 F)"
                          : "Revenez demain"}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <Quiz />
    </div>
  );
}
