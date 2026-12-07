import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getLiveMatches } from "./live.functions";
import type { Match } from "./sports";

/** Only provider-backed fixtures are returned; never substitute demo matches. */
export function useMatches() {
  const fetchLive = useServerFn(getLiveMatches);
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
  return q.data ?? { list: [], real: false };
}
