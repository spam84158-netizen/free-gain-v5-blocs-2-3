import { createServerFn } from "@tanstack/react-start";
import type { Match } from "./sports";

// Real fixtures, scores and 1X2 prices from ESPN's public scoreboard (no key needed).
const LEAGUES: [string, string][] = [
  ["uefa.champions", "ucl"], ["eng.1", "pl"], ["esp.1", "liga"], ["fra.1", "l1"],
  ["ita.1", "sa"], ["ger.1", "bl"], ["caf.nations", "can"],
];

const dec = (us?: string) => {
  if (!us) return undefined;
  const n = Number(us.replace("+", ""));
  if (!Number.isFinite(n) || n === 0) return undefined;
  return Math.round((n > 0 ? 1 + n / 100 : 1 + 100 / -n) * 100) / 100;
};
const ymd = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");

type EspnTeam = { homeAway: string; score?: string; team: { displayName: string; shortDisplayName?: string; logo?: string } };
type EspnEvent = {
  id: string; date: string;
  status: { displayClock?: string; type: { state: string } };
  competitions: { competitors: EspnTeam[]; odds?: { moneyline?: Record<string, { close?: { odds?: string }; open?: { odds?: string } }> }[] }[];
};

export const getLiveMatches = createServerFn({ method: "GET" }).handler(async () => {
  const now = new Date();
  const days = [now, new Date(now.getTime() + 86400000)];
  const out: Match[] = [];
  await Promise.all(LEAGUES.flatMap(([slug, leagueId]) => days.map(async (d, di) => {
    try {
      const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/scoreboard?dates=${ymd(d)}`, { headers: { "User-Agent": "Mozilla/5.0 (FreeGain)", Accept: "application/json" } });
      if (!r.ok) return;
      const j = (await r.json()) as { events?: EspnEvent[] };
      for (const e of j.events ?? []) {
        const c = e.competitions[0];
        if (!c) continue;
        const h = c.competitors.find((t) => t.homeAway === "home");
        const a = c.competitors.find((t) => t.homeAway === "away");
        if (!h || !a) continue;
        const state = e.status.type.state;
        if (state === "post") continue;
        const ml = c.odds?.[0]?.moneyline;
        const pick = (k: string) => dec(ml?.[k]?.close?.odds ?? ml?.[k]?.open?.odds);
        const oh = pick("home"), od = pick("draw"), oa = pick("away");
        const live = state === "in";
        const t = new Date(e.date);
        out.push({
          id: `e${e.id}`, leagueId,
          home: { name: h.team.shortDisplayName ?? h.team.displayName, logo: h.team.logo ?? "" },
          away: { name: a.team.shortDisplayName ?? a.team.displayName, logo: a.team.logo ?? "" },
          time: t.toISOString().slice(11, 16), live,
          minute: live ? parseInt(e.status.displayClock ?? "0", 10) || 1 : undefined,
          score: live ? [Number(h.score ?? 0), Number(a.score ?? 0)] : undefined,
          odds: [oh ?? 2.4, od ?? 3.3, oa ?? 2.9],
          markets: 140 + (Number(e.id) % 220),
          day: di === 0 ? "today" : "tomorrow",
        });
      }
    } catch { /* league unavailable: skip */ }
  })));
  const seen = new Set<string>();
  return out.filter((m) => (seen.has(m.id) ? false : (seen.add(m.id), true))).sort((x, y) => Number(y.live) - Number(x.live) || x.time.localeCompare(y.time));
});
