// Données sportives réelles (rencontres, scores, équipes, compétitions) lues sur le tableau public ESPN.
// Ce fichier ne calcule AUCUNE cote affichée : les prix du fournisseur sont gardés dans `provider`,
// simple signal pour le générateur Free Gain (src/lib/odds-engine.ts), et ne quittent pas le serveur.
import type { Fixture } from "./odds-engine";

const KNOWN: Record<string, string> = { "775": "ucl", "700": "pl", "740": "liga", "710": "l1", "730": "sa", "720": "bl" };
const DAYS = 3;

const dec = (us?: string | number) => {
  if (us === undefined || us === null || us === "") return undefined;
  const n = Number(String(us).replace("+", ""));
  if (!Number.isFinite(n) || n === 0) return undefined;
  return Math.round((n > 0 ? 1 + n / 100 : 1 + 100 / -n) * 100) / 100;
};
const ymd = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");

type EspnTeam = { homeAway: string; score?: string; team: { displayName: string; shortDisplayName?: string; logo?: string } };
type Line = { close?: { odds?: string }; open?: { odds?: string } };
type EspnEvent = {
  id: string; uid?: string; date: string; links?: { href?: string; rel?: string[] }[];
  status: { displayClock?: string; type: { state: string } };
  competitions: { altGameNote?: string; competitors: EspnTeam[]; odds?: { moneyline?: Record<string, Line>; drawOdds?: { moneyLine?: number } }[] }[];
};

export async function fetchFixtures(): Promise<Fixture[]> {
  const now = new Date();
  const today = ymd(now);
  const tomorrow = ymd(new Date(now.getTime() + 86400000));
  const out: Fixture[] = [];
  const headers = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36", Accept: "application/json" };
  // ESPN rejects date ranges (400): one request per day (today, tomorrow, day after).
  const urls = Array.from({ length: DAYS }, (_, i) => `https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard?dates=${ymd(new Date(now.getTime() + i * 86400000))}&limit=400`);
  await Promise.all(urls.map(async (url) => {
    try {
      const r = await fetch(url, { headers });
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
        const lid = /l:(\d+)/.exec(e.uid ?? "")?.[1] ?? "0";
        const leagueId = KNOWN[lid] ?? `espn-${lid}`;
        const lname = (c.altGameNote ?? "Football").split(",")[0]!.trim();
        const ml = c.odds?.[0]?.moneyline;
        const pick = (k: string) => dec(ml?.[k]?.close?.odds ?? ml?.[k]?.open?.odds);
        const oh = pick("home"), oa = pick("away"), od = pick("draw") ?? dec(c.odds?.[0]?.drawOdds?.moneyLine);
        const hasOdds = oh !== undefined && od !== undefined && oa !== undefined;
        const live = state === "in";
        const t = new Date(e.date);
        out.push({
          id: `e${e.id}`, leagueId, espnLeague: lid,
          url: e.links?.find((l) => l.rel?.includes("summary"))?.href ?? e.links?.[0]?.href,
          leagueName: lname,
          league: KNOWN[lid] ? undefined : { id: leagueId, name: lname, country: "Football", cc: "eu", logo: `https://a.espncdn.com/i/leaguelogos/soccer/500/${lid}.png` },
          home: { name: h.team.shortDisplayName ?? h.team.displayName, logo: h.team.logo ?? "" },
          away: { name: a.team.shortDisplayName ?? a.team.displayName, logo: a.team.logo ?? "" },
          time: t.toISOString().slice(11, 16), start: t.toISOString(), live,
          minute: live ? parseInt(e.status.displayClock ?? "0", 10) || 1 : undefined,
          score: live ? [Number(h.score ?? 0), Number(a.score ?? 0)] : undefined,
          provider: hasOdds ? [oh!, od!, oa!] : undefined,
          markets: 0,
          day: ymd(t) <= today ? "today" : ymd(t) === tomorrow ? "tomorrow" : "after",
        });
      }
    } catch { /* source indisponible : aucun match fictif n’est ajouté */ }
  }));
  const seen = new Set<string>();
  return out.filter((m) => (seen.has(m.id) ? false : (seen.add(m.id), true))).sort((x, y) => Number(y.live) - Number(x.live) || x.time.localeCompare(y.time));
}
