import { evalLeg } from "./settle-rules";
import type { Match, Selection } from "./sports";

const POPULAR = ["ucl", "pl", "liga", "l1", "sa", "bl", "can"];
/** Rareté : 1 coupon sur RARE reçoit une offre. */
const RARE = 5;

/** Offre de cash-out (null = pas proposé). Base 50 % de la mise, ajustée selon la tendance, entre 15 % et 80 %. */
export function cashoutOffer(b: { id: string; stake: number; selections: Selection[] }, matches: Match[]): number | null {
  let hash = 0;
  for (const ch of b.id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  if (hash % RARE) return null;
  let k = 0.5;
  for (const s of b.selections) {
    const m = matches.find((x) => x.id === s.matchId);
    if (!m || !POPULAR.includes(m.leagueId)) return null;
    if (!m.live || !m.score) {
      // Coup d'envoi passé mais pas de score en direct : pas d'offre.
      if (Date.parse(s.ev?.start ?? "") <= Date.now()) return null;
      continue;
    }
    if (/-p[12]\./.test(s.id)) return null;
    const at = { all: m.score, first: null, h1Done: false, ftDone: false };
    const sure = evalLeg(s.id, s.matchId, at);
    if (sure === "lost") return null;
    const time = Math.min(1, (m.minute ?? 1) / 90);
    if (sure === "won") k *= 1.3;
    else k *= evalLeg(s.id, s.matchId, { ...at, ftDone: true }) === "lost" ? 1 - 0.7 * time : 1 + 0.5 * time;
  }
  return Math.floor(b.stake * Math.min(0.8, Math.max(0.15, k)));
}
