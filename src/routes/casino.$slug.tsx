import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useSoundSetting } from "@/lib/use-sound";
import { stopAllSfx } from "@/lib/sfx";
import { ArrowLeft, Info, Volume2, VolumeX } from "lucide-react";
import { gameBySlug } from "@/lib/games";
import { useStore } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { Crash } from "@/components/games/Crash";
import { Mines } from "@/components/games/Mines";
import { Plinko } from "@/components/games/Plinko";
import { Coin } from "@/components/games/Coin";
import { Dice } from "@/components/games/Dice";
import { Wheel } from "@/components/games/Wheel";
import { Roulette } from "@/components/games/Roulette";
import { Slots } from "@/components/games/Slots";
import { Penalty } from "@/components/games/Penalty";
import { Tower } from "@/components/games/Tower";
import { HiLo } from "@/components/games/HiLo";
import { LionJump } from "@/components/games/LionJump";
import { GameSlug } from "@/components/games/StakePanel";
import { cashbackAmount } from "@/lib/rules";
import { toast } from "sonner";
import { useSettings } from "@/lib/settings";
import { themeFor } from "@/lib/game-themes";
import { BatteryCard } from "@/components/fg/BatteryCard";

/** Each game has its own environment behind the table. */
const SCENES: Record<string, string> = {
  crash: "linear-gradient(180deg,var(--fg-blue),transparent 60%)",
  mines: "radial-gradient(circle at 20% 0%,var(--fg-amber),transparent 55%)",
  plinko: "radial-gradient(circle at 50% -10%,var(--fg-pink),transparent 60%)",
  coin: "radial-gradient(circle at 50% 0%,var(--fg-yellow),transparent 60%)",
  dice: "radial-gradient(circle at 80% 0%,var(--fg-blue),transparent 55%)",
  wheel: "conic-gradient(from 0deg at 50% -20%,var(--fg-red),var(--fg-yellow),var(--fg-green),var(--fg-pink),var(--fg-red))",
  roulette: "radial-gradient(ellipse at 50% 0%,var(--fg-green),transparent 65%)",
  slots: "radial-gradient(circle at 50% 0%,var(--fg-pink),transparent 60%)",
  penalty: "linear-gradient(180deg,var(--fg-green),transparent 70%)",
  tower: "linear-gradient(180deg,var(--fg-blue),transparent 70%)",
  hilo: "radial-gradient(ellipse at 50% 0%,var(--fg-red),transparent 65%)",
};

export const Route = createFileRoute("/casino/$slug")({
  loader: ({ params }) => { const g = gameBySlug(params.slug); if (!g) throw notFound(); return { name: g.name, tagline: g.tagline }; },
  head: ({ loaderData }) => ({ meta: [
    { title: loaderData ? `${loaderData.name} — Casino Free Gain` : "Jeu — Free Gain" },
    { name: "description", content: loaderData?.tagline ?? "Jeu du casino Free Gain" },
    { property: "og:title", content: loaderData ? `${loaderData.name} — Free Gain` : "Jeu — Free Gain" },
    { property: "og:description", content: loaderData?.tagline ?? "Casino Free Gain" },
  ] }),
  component: GamePage,
});

function GamePage() {
  const { slug } = Route.useParams();
  const g = gameBySlug(slug)!;
  const { balance, gameNet, claimCashback } = useStore();
  const cb = cashbackAmount(gameNet[g.slug] ?? 0, g.cashback);
  const { on: sound, toggle: toggleSound } = useSoundSetting();
  const { games: gameCfg } = useSettings();
  const enabled = gameCfg[g.slug]?.enabled !== false;
  const [rules, setRules] = useState(false);
  // Quitter un jeu (ou passer à un autre) coupe immédiatement tous les sons.
  useEffect(() => () => stopAllSfx(), [slug]);
  const body = { crash: <Crash variant={g.variant} />, mines: <Mines />, plinko: <Plinko />, coin: <Coin />, dice: <Dice />, wheel: <Wheel />, roulette: <Roulette />, slots: <Slots />, penalty: <Penalty />, tower: <Tower />, hilo: <HiLo />, lion: <LionJump /> }[g.kind];

  return (
    <div className="fg-content-page fg-stagger space-y-4 p-4 pb-8">
      <nav className="flex items-center justify-between gap-2" aria-label="Navigation du jeu">
        <Link to="/casino" className="ink-btn !min-h-10 bg-card !px-3.5 text-sm text-foreground" aria-label="Retour au casino">
          <ArrowLeft className="size-4" />Casino
        </Link>

        <div className="flex gap-2">
          <button
            onClick={toggleSound}
            aria-label={sound ? "Couper le son" : "Activer le son"}
            aria-pressed={sound}
            className="ink-btn !min-h-10 !w-10 !px-0 bg-card text-foreground"
          >
            {sound ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
          </button>
          <button
            onClick={() => setRules(!rules)}
            aria-label="Règles"
            aria-expanded={rules}
            aria-controls="game-rules"
            className="ink-btn !min-h-10 !w-10 !px-0 bg-card text-foreground"
          >
            <Info className="size-5" />
          </button>
        </div>
      </nav>

      <header
        className="rounded-[22px] border-2 border-edge bg-ink p-3.5 text-cream sm:p-5"
        style={{ boxShadow: "0 4px 0 var(--fg-yellow)" }}
      >
        <div className="flex items-center gap-3">
          <img src={g.img} alt="" className="size-14 shrink-0 rounded-2xl border-2 border-cream object-cover sm:size-20" />
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-widest opacity-70">Free Gain · Casino Originals</div>
            <h1 className="mt-1 break-words font-display text-xl font-extrabold leading-tight tracking-tight sm:text-2xl">{g.name}</h1>
          </div>
        </div>

        <p className="mt-3 max-w-xl text-[13px] leading-snug opacity-80">{g.tagline}</p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          <span className="num rounded-full border-2 border-cream px-2.5 py-1 text-[11px] font-bold">RTP {g.rtp}%</span>
          <span className="num rounded-full border-2 border-edge bg-fg-yellow px-2.5 py-1 text-[11px] font-bold text-ink">Cashback {g.cashback} %</span>
          <span className="num rounded-full border-2 border-cream px-2.5 py-1 text-[11px]">Solde · {fmtF(balance)}</span>
        </div>
      </header>

      {rules && (
        <section id="game-rules" className="ink-card p-5 text-sm leading-relaxed text-muted-foreground">
          <h2 className="eyebrow mb-2 text-foreground">Règles du jeu</h2>
          {g.tagline} RTP indicatif <span className="num">{g.rtp} %</span>. Identifiant de tour visible dans l'historique.
        </section>
      )}

      <section className="ink-card grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3">
        <div className="min-w-0 flex-1">
          <div className="eyebrow mb-1">Votre cashback</div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            <span className="num font-bold text-foreground">{g.cashback} %</span> de vos pertes vous reviennent en bonus.
          </p>
        </div>
        <button
          disabled={cb <= 0}
          onClick={() => { claimCashback(g.slug, cb, g.name); toast.success(`Cashback ${fmtF(cb)} ajouté au bonus`); }}
          className="ink-btn num !min-h-10 bg-fg-yellow !px-3.5 text-sm text-ink disabled:opacity-40"
        >
          {cb > 0 ? `Récupérer ${fmtF(cb)}` : "0 F"}
        </button>
      </section>

      <BatteryCard compact />

      <GameSlug.Provider key={g.slug} value={g.slug}>
        <section
          aria-label={`Table de jeu ${g.name}`}
          className="ink-card relative isolate overflow-hidden p-2 sm:p-4"
        >
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-20 bg-cover bg-center opacity-30"
            style={{ backgroundImage: `url(${g.img})` }}
          />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-background/80" />
          <div className="rounded-2xl" style={{ background: themeFor(g.slug)?.scene ?? SCENES[g.kind] }}>
            {enabled ? body : <div className="fg-empty"><strong>Jeu temporairement désactivé</strong>Ce jeu est temporairement désactivé.</div>}
          </div>
        </section>
      </GameSlug.Provider>
    </div>
  );
}
