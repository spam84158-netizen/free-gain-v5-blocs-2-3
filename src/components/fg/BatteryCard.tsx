import { Link } from "@tanstack/react-router";
import { BatteryCharging, BatteryLow, Gift, Sparkles } from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BATTERY_DRAIN, BATTERY_RECHARGE_MIN, FREE_ROUND_MAX_STAKE } from "@/lib/rules";

/**
 * Batterie du joueur : une jauge de 0 à 100 %, sans argent dedans.
 * Elle se décharge à chaque partie ou pari ; une recharge (dépôt dès 500 F) la remet à 100 %
 * et offre des « chances » : tours casino offerts et tours de roue bonus, utilisables tant qu'elle n'est pas vide.
 */
export function BatteryCard({ compact = false }: { compact?: boolean }) {
  const { battery, freeRounds, spins } = useStore();
  const pct = Math.round(Math.min(100, Math.max(0, battery)));
  const empty = pct <= 0;
  const Icon = empty ? BatteryLow : BatteryCharging;
  const tone = empty ? "text-loss" : pct <= 25 ? "text-amber" : "text-gain";
  const bar = empty ? "bg-loss" : pct <= 25 ? "bg-amber" : "bg-gain";

  if (compact) return (
    <div className="flex items-center gap-3 border-b px-4 py-2 text-xs">
      <Icon className={cn("size-4 shrink-0", tone)} />
      <div className="min-w-0 flex-1">
        <div className="flex justify-between"><span className="font-medium">Batterie</span><span className="num">{pct} %</span></div>
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted"><div className={cn("h-full transition-all", bar)} style={{ width: `${pct}%` }} /></div>
      </div>
      <span className={cn("num shrink-0 rounded-full border px-2 py-0.5 font-semibold", freeRounds > 0 && !empty ? "border-primary/40 bg-primary/10 text-primary" : "text-muted-foreground")}>
        {freeRounds} tour{freeRounds > 1 ? "s" : ""} offert{freeRounds > 1 ? "s" : ""}
      </span>
    </div>
  );

  return (
    <div className="mx-3 mt-2 space-y-3 rounded-lg border p-3 text-xs">
      <div className="flex items-center gap-3">
        <Icon className={cn("size-7 shrink-0", tone)} />
        <div className="min-w-0 flex-1">
          <div className="flex justify-between font-medium"><span>Batterie</span><span className="num">{pct} %</span></div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className={cn("h-full transition-all", bar)} style={{ width: `${pct}%` }} /></div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-elevated p-2"><div className="eyebrow flex items-center gap-1 text-[9px]"><Gift className="size-3" />Tours casino offerts</div><div className="num text-base font-bold">{freeRounds}</div></div>
        <div className="rounded-lg bg-elevated p-2"><div className="eyebrow flex items-center gap-1 text-[9px]"><Sparkles className="size-3" />Tours de roue bonus</div><div className="num text-base font-bold">{spins}</div></div>
      </div>
      <p className="text-muted-foreground">
        Elle ne contient pas d'argent et perd {BATTERY_DRAIN} % à chaque partie ou pari. Un dépôt dès {fmtF(BATTERY_RECHARGE_MIN)} la recharge à 100 % et offre des chances :
        1 tour casino offert et 1 tour de roue dès {fmtF(500)}, 3 tours offerts dès {fmtF(2000)}, 5 tours offerts et 2 tours de roue dès {fmtF(5000)}.
        Un tour offert s'utilise automatiquement sur une mise jusqu'à {fmtF(FREE_ROUND_MAX_STAKE)} : la mise est prise en charge par la maison. Batterie vide, les chances sont en pause jusqu'à la prochaine recharge.
      </p>
      {empty && <Link to="/wallet" search={{ tab: "dep" }} className="press bg-grad-primary flex h-10 items-center justify-center rounded-lg font-bold">Recharger (dépôt dès {fmtF(BATTERY_RECHARGE_MIN)})</Link>}
    </div>
  );
}
