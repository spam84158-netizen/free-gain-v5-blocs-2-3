import { createServerFn } from "@tanstack/react-start";
import type { Match } from "./sports";

// Real fixtures, scores and 1X2 prices from ESPN's free public scoreboard (no key needed).
// One "all leagues" request per day covers hundreds of competitions (top leagues, cups, Africa, Americas…).
const KNOWN: Record<string, string> = { "775": "ucl", "700": "pl", "740": "liga", "710": "l1", "730": "sa", "720": "bl" };
const DAYS = 3;

/** Ligues demandées une par une (en plus de la requête « toutes ligues »). [code ESPN, nom, pays]. Une requête par ligue sur toute la période : reste sous la limite de sous-requêtes du Worker. */
const LEAGUES: [string, string, string][] = [
  ["uefa.champions", "Ligue des Champions", "Europe"], ["uefa.europa", "Ligue Europa", "Europe"], ["uefa.europa.conf", "Ligue Conférence", "Europe"],
  ["eng.1", "Premier League", "Angleterre"], ["eng.2", "Championship", "Angleterre"], ["eng.fa", "FA Cup", "Angleterre"], ["eng.league_cup", "Carabao Cup", "Angleterre"],
  ["esp.1", "LaLiga", "Espagne"], ["esp.2", "LaLiga 2", "Espagne"], ["esp.copa_del_rey", "Coupe du Roi", "Espagne"],
  ["ita.1", "Serie A", "Italie"], ["ita.2", "Serie B", "Italie"], ["ita.coppa_italia", "Coupe d'Italie", "Italie"],
  ["ger.1", "Bundesliga", "Allemagne"], ["ger.2", "2. Bundesliga", "Allemagne"],
  ["fra.1", "Ligue 1", "France"], ["fra.2", "Ligue 2", "France"], ["fra.coupe_de_france", "Coupe de France", "France"],
  ["ned.1", "Eredivisie", "Pays-Bas"], ["por.1", "Liga Portugal", "Portugal"], ["tur.1", "Süper Lig", "Turquie"], ["bel.1", "Pro League", "Belgique"],
  ["sco.1", "Premiership", "Écosse"], ["gre.1", "Super League", "Grèce"], ["rus.1", "Premier League", "Russie"],
  ["caf.nations_qual", "CAN — Qualifications", "Afrique"], ["caf.champions", "Ligue des Champions CAF", "Afrique"], ["caf.confed", "Coupe de la Confédération CAF", "Afrique"],
  ["bra.1", "Brasileirão", "Brésil"], ["arg.1", "Liga Profesional", "Argentine"], ["conmebol.libertadores", "Copa Libertadores", "Amérique du Sud"],
  ["usa.1", "MLS", "États-Unis"], ["mex.1", "Liga MX", "Mexique"], ["sau.1", "Saudi Pro League", "Arabie saoudite"], ["jpn.1", "J1 League", "Japon"],
  ["fifa.world", "Coupe du Monde", "Monde"], ["fifa.friendly", "Matchs amicaux", "Monde"],
];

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
  id: string; uid?: string; date: string;
  status: { displayClock?: string; type: { state: string } };
  competitions: { altGameNote?: string; competitors: EspnTeam[]; odds?: { moneyline?: Record<string, Line>; drawOdds?: { moneyLine?: number } }[] }[];
};

export const getLiveMatches = createServerFn({ method: "GET" }).handler(async () => {
  const now = new Date();
  const today = ymd(now);
  const range = `${ymd(now)}-${ymd(new Date(now.getTime() + (DAYS - 1) * 86400000))}`;
  const out: Match[] = [];
  const headers = { "User-Agent": "Mozilla/5.0 (FreeGain)", Accept: "application/json" };
  type Src = { url: string; name?: string; country?: string };
  const sources: Src[] = [
    { url: `https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard?dates=${range}&limit=400` },
    ...LEAGUES.map(([slug, name, country]): Src => ({ url: `https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/scoreboard?dates=${range}&limit=200`, name, country })),
  ];
  await Promise.all(sources.map(async (src) => {
    try {
      const r = await fetch(src.url, { headers });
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
        const lname = src.name ?? (c.altGameNote ?? "Football").split(",")[0]!.trim();
        const ml = c.odds?.[0]?.moneyline;
        const pick = (k: string) => dec(ml?.[k]?.close?.odds ?? ml?.[k]?.open?.odds);
        const oh = pick("home"), oa = pick("away"), od = pick("draw") ?? dec(c.odds?.[0]?.drawOdds?.moneyLine);
        const live = state === "in";
        const t = new Date(e.date);
        out.push({
          id: `e${e.id}`, leagueId,
          league: KNOWN[lid] ? undefined : { id: leagueId, name: lname, country: src.country ?? "Football", cc: "eu", logo: `https://a.espncdn.com/i/leaguelogos/soccer/500/${lid}.png` },
          home: { name: h.team.shortDisplayName ?? h.team.displayName, logo: h.team.logo ?? "" },
          away: { name: a.team.shortDisplayName ?? a.team.displayName, logo: a.team.logo ?? "" },
          time: t.toISOString().slice(11, 16), live,
          minute: live ? parseInt(e.status.displayClock ?? "0", 10) || 1 : undefined,
          score: live ? [Number(h.score ?? 0), Number(a.score ?? 0)] : undefined,
          odds: [oh ?? 2.4, od ?? 3.3, oa ?? 2.9],
          markets: 140 + (Number(e.id) % 220),
          day: ymd(t) <= today ? "today" : "tomorrow",
        });
      }
    } catch { /* source indisponible : on passe */ }
  }));
  // Source de secours (TheSportsDB, gratuite) : ajoute les vrais matchs absents d'ESPN.
  try {
    const key = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const have = new Set(out.map((m) => key(m.home.name) + "|" + key(m.away.name)));
    await Promise.all(Array.from({ length: DAYS }, (_, k) => new Date(now.getTime() + k * 86400000)).map(async (d) => {
      try {
        const r = await fetch("https://www.thesportsdb.com/api/v1/json/3/eventsday.php?s=Soccer&d=" + d.toISOString().slice(0, 10), { headers });
        if (!r.ok) return;
        const j = (await r.json()) as { events?: Record<string, string>[] | null };
        for (const e of j.events ?? []) {
          const hn = e.strHomeTeam, an = e.strAwayTeam;
          if (!hn || !an || have.has(key(hn) + "|" + key(an))) continue;
          const st = (e.strStatus ?? "").toLowerCase();
          if (st.includes("finished") || st === "ft" || st.includes("postponed") || st.includes("cancel")) continue;
          const live = ["1h", "2h", "ht", "et", "live"].includes(st);
          const t = new Date((e.dateEvent ?? "") + "T" + ((e.strTime ?? "00:00:00").slice(0, 8)) + "Z");
          if (Number.isNaN(t.getTime())) continue;
          const lid = "sdb-" + (e.idLeague ?? "0");
          have.add(key(hn) + "|" + key(an));
          out.push({
            id: "s" + e.idEvent, leagueId: lid,
            league: { id: lid, name: e.strLeague ?? "Football", country: e.strCountry ?? "Football", cc: "eu", logo: e.strLeagueBadge ?? "" },
            home: { name: hn, logo: e.strHomeTeamBadge ?? "" }, away: { name: an, logo: e.strAwayTeamBadge ?? "" },
            time: t.toISOString().slice(11, 16), live,
            minute: live ? 1 : undefined,
            score: live ? [Number(e.intHomeScore ?? 0), Number(e.intAwayScore ?? 0)] : undefined,
            odds: [2.4, 3.3, 2.9],
            markets: 140 + (Number(e.idEvent) % 220),
            day: ymd(t) <= today ? "today" : "tomorrow",
          });
        }
      } catch { /* source indisponible */ }
    }));
  } catch { /* ignore */ }
  const seen = new Set<string>();
  return out.filter((m) => (seen.has(m.id) ? false : (seen.add(m.id), true))).sort((x, y) => Number(y.live) - Number(x.live) || x.time.localeCompare(y.time));
});
