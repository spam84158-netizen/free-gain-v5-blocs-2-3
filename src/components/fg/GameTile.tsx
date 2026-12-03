import { memo } from "react";
import { Link } from "@tanstack/react-router";
import type { Game } from "@/lib/games";
import { cn } from "@/lib/utils";

export const GameTile = memo(function GameTile({ g, size = "md" }: { g: Game; size?: "md" | "lg" }) {
  return (
    <Link to="/casino/$slug" params={{ slug: g.slug }} className={cn("press group relative block overflow-hidden rounded-lg border bg-card [content-visibility:auto] [contain-intrinsic-size:120px]", size === "lg" ? "w-40 shrink-0" : "")}>
      <img src={g.img} alt={g.name} loading="lazy" decoding="async" width={200} height={200} className="aspect-square w-full object-cover" />
      <div className="scrim absolute inset-0" />
      {g.badge && (
        <span className="absolute left-1.5 top-1.5 rounded-full border border-primary/40 bg-primary/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-primary">{g.badge}</span>
      )}
      <div className="absolute inset-x-0 bottom-0 p-2">
        <div className="truncate text-[12px] font-semibold leading-tight">{g.name}</div>
        <div className="num text-[10px] text-muted-foreground">RTP {g.rtp}% · <span className="text-primary">{g.cashback}% remboursé</span></div>
      </div>
    </Link>
  );
});
