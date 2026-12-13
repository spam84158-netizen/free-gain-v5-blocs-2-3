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
  crash: "linear-gradient(180deg,#0b2a5b22,transparent 60%)",
  mines: "radial-gradient(circle at 20% 0%,#3a2a1066,transparent 55%),repeating-linear-gradient(45deg,#ffffff05 0 8px,transparent 8px 16px)",
  plinko: "radial-gradient(circle at 50% -10%,#ff3dbe55,transparent 60%)",
  coin: "radial-gradient(circle at 50% 0%,#f5b70055,transparent 60%)",
  dice: "radial-gradient(circle at 80% 0%,#00c2ff44,transparent 55%)",
  wheel: "conic-gradient(from 0deg at 50% -20%,#ff5a3c33,#f5b70033,#3ddc8433,#7c5cff33,#ff5a3c33)",
  roulette: "radial-gradient(ellipse at 50% 0%,#0f6b3a77,transparent 65%)",
  slots: "radial-gradient(circle at 50% 0%,#a020f055,transparent 60%)",
  penalty: "linear-gradient(180deg,#22543a44,transparent 70%)",
  tower: "linear-gradient(180deg,#5a3cff33,transparent 70%)",
  hilo: "radial-gradient(ellipse at 50% 0%,#8b0d2a66,transparent 65%)",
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
    <div className="fg-content-page">
      <div className="grid grid-cols-[auto_1fr_auto_auto] border-b">
        <Link to="/casino" aria-label="Retour" className="flex items-center border-r px-3"><ArrowLeft className="size-4" /></Link>
        <div className="flex items-center gap-2 px-3 py-2.5"><img src={g.img} alt="" className="size-7 rounded object-cover" /><div><div className="text-sm font-semibold leading-tight">{g.name}</div><div className="num text-[10px] text-muted-foreground">RTP {g.rtp}% · {fmtF(balance)}</div></div></div>
        <button onClick={toggleSound} aria-label={sound ? "Couper le son" : "Activer le son"} className="border-l px-3">{sound ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}</button>
        <button onClick={() => setRules(!rules)} aria-label="Règles" className="border-l px-3"><Info className="size-4" /></button>
      </div>
      {rules && <div className="border-b bg-card p-4 text-sm text-muted-foreground"><div className="eyebrow mb-1">Règles</div>{g.tagline} RTP indicatif {g.rtp} %. Identifiant de tour visible dans l'historique.</div>}
      <div className="flex items-center gap-3 border-b bg-primary/5 px-4 py-2.5 text-xs">
        <span className="num rounded-full bg-primary px-2 py-0.5 font-bold text-primary-foreground">{g.cashback} %</span>
        <span className="flex-1 text-muted-foreground">de vos pertes vous reviennent en bonus.</span>
        <button disabled={cb <= 0} onClick={() => { claimCashback(g.slug, cb, g.name); toast.success(`Cashback ${fmtF(cb)} ajouté au bonus`); }} className="press num rounded-md border border-primary/40 px-2.5 py-1 font-semibold text-primary disabled:opacity-40">{cb > 0 ? `Récupérer ${fmtF(cb)}` : "0 F"}</button>
      </div>
      <BatteryCard compact />
      <GameSlug.Provider key={g.slug} value={g.slug}><div className="relative isolate overflow-hidden p-3">
        <div aria-hidden="true" className="absolute inset-0 -z-20 bg-cover bg-center opacity-30" style={{ backgroundImage: `url(${g.img})` }} />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-background/80" />
        <div className="rounded-xl" style={{ background: themeFor(g.slug)?.scene ?? SCENES[g.kind] }}>{enabled ? body : <div className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">Ce jeu est temporairement désactivé.</div>}</div>
      </div></GameSlug.Provider>
    </div>
  );
}
