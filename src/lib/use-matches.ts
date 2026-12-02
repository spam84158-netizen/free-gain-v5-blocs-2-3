import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getLiveMatches } from "./live.functions";
import { matches as demo, type Match } from "./sports";

/** Real fixtures when the server is reachable; demo fixtures otherwise so the app always works. */
export function useMatches() {
  const fetchLive = useServerFn(getLiveMatches);
  const q = useQuery({
    queryKey: ["matches"],
    queryFn: async (): Promise<{ list: Match[]; real: boolean }> => {
      try {
        const list = await fetchLive();
        return list.length ? { list, real: true } : { list: demo, real: false };
      } catch { return { list: demo, real: false }; }
    },
    placeholderData: { list: demo, real: false },
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
  return q.data ?? { list: demo, real: false };
}
