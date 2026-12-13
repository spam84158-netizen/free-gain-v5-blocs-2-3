import { Link } from "@tanstack/react-router";
import { marketsFor, type Match } from "@/lib/sports";
import { Crest } from "./Crest";
import { OddButton } from "./OddButton";

export function MatchRow({ m }: { m: Match }) {
  const name = `${m.home.name} – ${m.away.name}`;
  return (
    <Link to="/match/$id" params={{ id: m.id }} className="block border-b px-3 py-2.5 hover:bg-accent/40">
      <div className="flex items-center gap-3">
        <div className="w-10 shrink-0 text-center">
          {m.live ? (
            <span className="num text-[11px] font-semibold text-loss"><span className="mr-1 inline-block size-1.5 animate-pulse rounded-full bg-loss align-middle" />{m.minute}'</span>
          ) : (
            <span className="num text-[11px] text-muted-foreground">{m.time}</span>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          {[m.home, m.away].map((t, k) => (
            <div key={t.name} className="flex items-center gap-2 text-sm">
              <Crest src={t.logo} alt={t.name} size={18} />
              <span className="truncate">{t.name}</span>
              {m.score && <span className="num ml-auto font-semibold">{m.score[k]}</span>}
            </div>
          ))}
        </div>
      </div>
      {m.odds ? (
        <div className="mt-2 flex items-center gap-1.5 pl-[52px]">
          {(["1", "X", "2"] as const).map((l, k) => (
            <OddButton key={l} label={l} sel={{ id: `${m.id}-1x2-${l}`, matchId: m.id, market: "1X2", label: l, odd: m.odds![k]!, matchName: name }} />
          ))}
          <span className="num shrink-0 pl-1 text-[10px] text-primary">+{marketsFor(m).length}</span>
        </div>
      ) : (
        <div className="mt-2 pl-[52px] text-[10px] text-muted-foreground">Cotes non disponibles</div>
      )}
    </Link>
  );
}
