import { useSyncExternalStore, memo } from "react";
import { Link } from "@tanstack/react-router";
import type { Game } from "@/lib/games";
import { cn } from "@/lib/utils";
import { fmtF } from "@/lib/format";
import { hashStr, seeded, simEvent, tilePlayers } from "@/lib/sim-names";

/** One fictitious activity line for a tile, deterministic for (slug, tick) so server and browser agree. */
function tileLine(slug: string, tick: number) {
  const who = tilePlayers(slug, 8)[tick % 8]!;
  const e = simEvent(seeded(hashStr(`${slug}:${tick}`)), who);
  const first = who.split(" ")[0]!;
  if (e.kind === "win") return { t: `${first} +${fmtF(e.payout)}`, tone: "gain" as const };
  if (e.kind === "loss") return { t: `${first} −${fmtF(e.stake)}`, tone: "loss" as const };
  if (e.kind === "bet") return { t: `${first} mise ${fmtF(e.stake)}`, tone: "muted" as const };
  return { t: `${first} vient d'arriver`, tone: "muted" as const };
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
    <Link to="/casino/$slug" params={{ slug: g.slug }} className={cn("press group relative block overflow-hidden rounded-lg border bg-card [content-visibility:auto] [contain-intrinsic-size:120px]", size === "lg" ? "w-40 shrink-0" : "")}>
      <img src={g.img} alt={g.name} loading="lazy" decoding="async" width={200} height={200} className="aspect-square w-full object-cover" />
      <div className="scrim absolute inset-0" />
      {g.badge && (
        <span className="absolute left-1.5 top-1.5 rounded-full border border-primary/40 bg-primary/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-primary">{g.badge}</span>
      )}
      <span title="Joueur fictif · démonstration" className={cn("absolute right-1.5 top-1.5 max-w-[70%] truncate rounded-full bg-background/70 px-1.5 py-0.5 text-[9px]", line.tone === "gain" ? "text-gain" : line.tone === "loss" ? "text-loss" : "text-muted-foreground")}>{line.t}</span>
      <div className="absolute inset-x-0 bottom-0 p-2">
        <div className="truncate text-[12px] font-semibold leading-tight">{g.name}</div>
        <div className="num text-[10px] text-muted-foreground">RTP {g.rtp}% · <span className="text-primary">{g.cashback}% remboursé</span></div>
      </div>
    </Link>
  );
});
