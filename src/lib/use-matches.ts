import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getLiveMatches } from "./live.functions";
import { capOdd, validOdds, type Match } from "./sports";
import { useSettings } from "./settings";

/** Matchs réels + cotes : source si disponible, sinon cotes fixées par l'admin. Jamais de match fictif. */
export function useMatches() {
  const fetchLive = useServerFn(getLiveMatches);
  const cfg = useSettings();
  const q = useQuery({
    queryKey: ["matches"],
    queryFn: async (): Promise<{ list: Match[]; real: boolean }> => {
      try {
        const list = await fetchLive();
        return { list, real: list.length > 0 };
      } catch { return { list: [], real: false }; }
    },
    placeholderData: { list: [], real: false },
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
  const base = q.data ?? { list: [], real: false };
  const manual = cfg.match_odds ?? {};
  const dflt = cfg.default_odds;
  return useMemo(() => ({
    real: base.real,
    list: base.list.map((m): Match => {
      // Cotes du générateur Free Gain : déjà calculées par le serveur, rien ne les remplace ici.
      if (m.gen) return m;
      const mo = manual[m.id];
      if (validOdds(mo)) return { ...m, odds: mo.map(capOdd) as [number, number, number], oddsFrom: "maison", markets: 16 };
      if (m.odds) return { ...m, odds: m.odds.map(capOdd) as [number, number, number] };
      if (dflt?.enabled && validOdds(dflt.odds)) return { ...m, odds: dflt.odds.map(capOdd) as [number, number, number], oddsFrom: "maison", markets: 16 };
      return m;
    }),
  }), [base, manual, dflt]);
}
