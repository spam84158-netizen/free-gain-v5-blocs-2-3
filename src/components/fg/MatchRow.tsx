import { Link } from "@tanstack/react-router";
import { marketsFor, type Match } from "@/lib/sports";
import { Crest } from "./Crest";
import { OddButton } from "./OddButton";
import { ChevronRight } from "lucide-react";

/** Carte de match compacte : horaire/direct, équipes, score, cotes 1X2 sélectionnables. */
export function MatchRow({ m }: { m: Match }) {
  const name = `${m.home.name} – ${m.away.name}`;
  return (
    <Link to="/match/$id" params={{ id: m.id }} className="fg-match">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        {m.live ? (
          <span className="num inline-flex items-center gap-1.5 rounded-full border-2 border-edge bg-fg-red px-2 py-0.5 text-[11px] font-bold text-white"><span className="size-1.5 animate-pulse rounded-full bg-white" />LIVE {m.minute}'</span>
        ) : (
          <span className="num rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-bold">{m.time}</span>
        )}
        <span className="inline-flex items-center text-[11px] font-semibold text-muted-foreground">+{marketsFor(m).length} marchés<ChevronRight className="size-3.5" /></span>
      </div>
      <div className="space-y-1.5">
        {[m.home, m.away].map((t, k) => (
          <div key={t.name} className="flex items-center gap-2.5">
            <Crest src={t.logo} alt={t.name} size={22} />
            <span className="min-w-0 flex-1 truncate font-display text-[15px] font-bold">{t.name}</span>
            {m.score && <span className="num min-w-7 rounded-lg bg-ink px-1.5 text-center text-sm font-bold text-cream">{m.score[k]}</span>}
          </div>
        ))}
      </div>
      {m.odds ? (
        <div className="mt-3 flex items-center gap-2">
          {(["1", "X", "2"] as const).map((l, k) => (
            <OddButton key={l} label={l} sel={{ id: `${m.id}-1x2-${l}`, matchId: m.id, market: "1X2", label: l, odd: m.odds![k]!, matchName: name }} />
          ))}
        </div>
      ) : (
        <div className="mt-3 rounded-xl bg-muted px-3 py-2 text-center text-xs text-muted-foreground">Cotes non disponibles</div>
      )}
    </Link>
  );
}
