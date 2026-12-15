import { memo } from "react";
import { Link } from "@tanstack/react-router";
import type { Game } from "@/lib/games";
import { cn } from "@/lib/utils";

/** Vignette de jeu compacte : image, nom, taux de retour et cashback. Aucune activité simulée. */
export const GameTile = memo(function GameTile({ g, size = "md" }: { g: Game; size?: "md" | "lg" }) {
  return (
    <Link to="/casino/$slug" params={{ slug: g.slug }} className={cn("fg-game-tile press", size === "lg" ? "w-28 shrink-0 sm:w-36" : "")}>
      <div className="fg-game-art">
        <img src={g.img} alt={g.name} loading="lazy" decoding="async" width={200} height={174} />
        {g.badge && <span className="fg-game-badge">{g.badge}</span>}
      </div>
      <div className="fg-game-info">
        <h3>{g.name}</h3>
        <p className="num">RTP {g.rtp}%</p>
      </div>
    </Link>
  );
});
