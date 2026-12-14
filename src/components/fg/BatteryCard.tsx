import { useState } from "react";
import { PayFlow } from "./PayFlow";
import { BatteryCharging, BatteryLow, Gift, Sparkles } from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BATTERY_DRAIN, FREE_ROUND_MAX_STAKE } from "@/lib/rules";

/**
 * Batterie du joueur : une jauge de 0 à 100 %, sans argent dedans.
 * Elle se décharge à chaque partie ou pari ; une recharge (dépôt dès 500 F) la remet à 100 %
 * et offre des « chances » : tours casino offerts et tours de roue bonus, utilisables tant qu'elle n'est pas vide.
 */
export function BatteryCard({ compact = false }: { compact?: boolean }) {
  const { battery, freeRounds, spins } = useStore();
  const [flow, setFlow] = useState(false);
  const pct = Math.round(Math.min(100, Math.max(0, battery)));
  const empty = pct <= 0;
  const Icon = empty ? BatteryLow : BatteryCharging;
  const tone = empty ? "text-loss" : pct <= 25 ? "text-amber" : "text-gain";
  const bar = empty ? "bg-fg-red" : pct <= 25 ? "bg-fg-amber" : "bg-fg-green";

  if (compact) return (
    <div className="flex items-center gap-3 border-b-2 border-line px-4 py-2 text-xs">
      <Icon className={cn("size-4 shrink-0", tone)} />
      <div className="min-w-0 flex-1">
        <div className="flex justify-between"><span className="font-medium">Batterie</span><span className="num">{pct} %</span></div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted"><div className={cn("h-full transition-all", bar)} style={{ width: `${pct}%` }} /></div>
      </div>
      <span className={cn("num shrink-0 rounded-full border-2 px-2 py-0.5 font-semibold", freeRounds > 0 && !empty ? "border-edge bg-fg-yellow text-ink" : "border-line text-muted-foreground")}>
        {freeRounds} tour{freeRounds > 1 ? "s" : ""} offert{freeRounds > 1 ? "s" : ""}
      </span>
    </div>
  );

  return (
    <div className="ink-card mx-3 mt-3 space-y-3 p-4 text-xs">
      <div className="flex items-center gap-3">
        <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-card", tone)} style={{ boxShadow: "0 3px 0 var(--edge-shadow)" }}>
          <Icon className="size-5" strokeWidth={2.2} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex justify-between font-display text-[15px] font-extrabold"><span>Batterie</span><span className="num">{pct} %</span></div>
          <div className="mt-2 h-3 overflow-hidden rounded-full border-2 border-edge bg-muted"><div className={cn("h-full transition-all", bar)} style={{ width: `${pct}%` }} /></div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl border-2 border-edge bg-muted p-2.5"><div className="eyebrow flex items-center gap-1 text-[9px]"><Gift className="size-3" />Tours casino offerts</div><div className="num text-base font-bold">{freeRounds}</div></div>
        <div className="rounded-2xl border-2 border-edge bg-muted p-2.5"><div className="eyebrow flex items-center gap-1 text-[9px]"><Sparkles className="size-3" />Tours de roue bonus</div><div className="num text-base font-bold">{spins}</div></div>
      </div>
      <p className="leading-relaxed text-muted-foreground">
        Elle ne contient pas d'argent et perd {BATTERY_DRAIN} % à chaque partie ou pari. Une recharge dédiée (dépôt séparé de votre compte de jeu, dès {fmtF(1000)}) remet la batterie à 100 % et offre des chances selon le montant net reçu :
        1 tour casino offert et 1 tour de roue dès {fmtF(500)}, 3 tours offerts dès {fmtF(2000)}, 5 tours offerts et 2 tours de roue dès {fmtF(5000)}.
        Un tour offert s'utilise automatiquement sur une mise jusqu'à {fmtF(FREE_ROUND_MAX_STAKE)} : la mise est prise en charge par la maison. Batterie vide, les chances sont en pause jusqu'à la prochaine recharge.
      </p>
      <button onClick={() => {
        const isApp = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
        if (!isApp) { window.dispatchEvent(new CustomEvent("fg:require-install", { detail: { action: "dep" } })); return; }
        setFlow(true);
      }} className={cn("ink-btn w-full text-xs", empty ? "bg-fg-red text-white" : "bg-card text-foreground")}>Recharger la batterie (dépôt séparé)</button>
      {flow && <PayFlow mode="dep" purpose="battery" available={0} onClose={() => setFlow(false)} />}
    </div>
  );
}
