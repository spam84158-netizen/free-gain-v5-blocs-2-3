import { useSyncExternalStore, memo } from "react";
import { Link } from "@tanstack/react-router";
import type { Game } from "@/lib/games";
import { cn } from "@/lib/utils";
import { fmtF } from "@/lib/format";
import { hashStr, seeded, simEvent, tilePlayers } from "@/lib/sim-names";

/** One activity line for a tile, deterministic for (slug, tick) so server and browser agree. */
function tileLine(slug: string, tick: number) {
  const who = tilePlayers(slug, 8)[tick % 8]!;
  const e = simEvent(seeded(hashStr(`${slug}:${tick}`)), who);
  const first = who.split(" ")[0]!;
  if (e.kind === "win") return { t: `Ex. ${first} +${fmtF(e.payout)}`, tone: "gain" as const };
  if (e.kind === "loss") return { t: `Ex. ${first} −${fmtF(e.stake)}`, tone: "loss" as const };
  if (e.kind === "bet") return { t: `Ex. ${first} mise ${fmtF(e.stake)}`, tone: "muted" as const };
  return { t: `Ex. ${first} vient d'arriver`, tone: "muted" as const };
}

// One shared clock for every tile (a timer per tile made the casino page heavy).
let clock = 0; const subs = new Set<() => void>(); let timer: ReturnType<typeof setInterval> | null = null;
const subscribe = (f: () => void) => { subs.add(f); if (!timer) timer = setInterval(() => { clock++; subs.forEach((s) => s()); }, 9000); return () => { subs.delete(f); if (!subs.size && timer) { clearInterval(timer); timer = null; } }; };
const useTick = (slug: string) => { const off = hashStr(slug) % 3; const div = 2 + off; return useSyncExternalStore(subscribe, () => Math.floor((clock + off) / div), () => 0); };

export const GameTile = memo(function GameTile({ g, size = "md" }: { g: Game; size?: "md" | "lg" }) {
  // Chaque tuile ne se redessine que quand SON compteur change (toutes les 2 à 4 impulsions).
  const tick = useTick(g.slug);
  const line = tileLine(g.slug, tick);
  return (
    <Link to="/casino/$slug" params={{ slug: g.slug }} className={cn("fg-game-tile press", size === "lg" ? "w-36 shrink-0 sm:w-44" : "")}>
      <div className="fg-game-art">
        <img src={g.img} alt={g.name} loading="lazy" decoding="async" width={200} height={174} />
        {g.badge && <span className="fg-game-badge">{g.badge}</span>}
      </div>
      <div className="fg-game-info">
        <h3>{g.name}</h3>
        <p className="num">RTP {g.rtp}%</p>
        <div className="mt-2 inline-flex rounded-md border border-primary/30 bg-primary/10 px-2 py-1 text-[11px] font-bold text-primary">{g.cashback}% remboursé</div>
      </div>
      <div className={cn("fg-game-example", line.tone === "gain" ? "text-gain" : line.tone === "loss" ? "text-loss" : "text-muted-foreground")}>
        <span className="mb-1 block text-[10px] font-semibold text-muted-foreground">Exemple simulé</span>{line.t}
      </div>
    </Link>
  );
});
