// Football display types and league metadata.
const crest = (id: number) => `https://media.api-sports.io/football/teams/${id}.png`;
const league = (id: number) => `https://media.api-sports.io/football/leagues/${id}.png`;
export const flag = (cc: string) => `https://flagcdn.com/w40/${cc}.png`;

export type Team = { name: string; logo: string };
const T = (name: string, id: number): Team => ({ name, logo: crest(id) });

export const teams = {
  rma: T("Real Madrid", 541), bar: T("Barcelona", 529), atm: T("Atlético Madrid", 530), sev: T("Sevilla", 536),
  mci: T("Manchester City", 50), liv: T("Liverpool", 40), ars: T("Arsenal", 42), che: T("Chelsea", 49), mun: T("Manchester United", 33), tot: T("Tottenham", 47),
  psg: T("Paris Saint-Germain", 85), om: T("Marseille", 81), ol: T("Lyon", 80), mon: T("Monaco", 91), lil: T("Lille", 79),
  bay: T("Bayern Munich", 157), bvb: T("Borussia Dortmund", 165), lev: T("Bayer Leverkusen", 168), rbl: T("RB Leipzig", 173),
  juv: T("Juventus", 496), int: T("Inter", 505), acm: T("AC Milan", 489), nap: T("Napoli", 492), rom: T("AS Roma", 497),
  civ: T("Côte d'Ivoire", 1501), sen: T("Senegal", 13), mar: T("Morocco", 31), nga: T("Nigeria", 19), cmr: T("Cameroon", 1530), egy: T("Egypt", 32),
};

export type League = { id: string; name: string; country: string; cc: string; logo: string };
export const leagues: League[] = [
  { id: "ucl", name: "Ligue des Champions", country: "Europe", cc: "eu", logo: league(2) },
  { id: "pl", name: "Premier League", country: "Angleterre", cc: "gb-eng", logo: league(39) },
  { id: "liga", name: "LaLiga", country: "Espagne", cc: "es", logo: league(140) },
  { id: "l1", name: "Ligue 1", country: "France", cc: "fr", logo: league(61) },
  { id: "sa", name: "Serie A", country: "Italie", cc: "it", logo: league(135) },
  { id: "bl", name: "Bundesliga", country: "Allemagne", cc: "de", logo: league(78) },
  { id: "can", name: "CAN — Qualifications", country: "Afrique", cc: "ci", logo: league(6) },
];

export type Match = {
  id: string; leagueId: string; home: Team; away: Team; time: string; live: boolean;
  minute?: number | undefined; score?: [number, number] | undefined; odds?: [number, number, number] | undefined; markets: number; day: "today" | "tomorrow" | "after";
  /** Set for real fixtures from leagues outside the built-in list. */
  league?: League | undefined;
};

// Live fixtures are loaded exclusively from the server-side data provider.
export type Selection = { id: string; matchId: string; label: string; market: string; odd: number; matchName: string };
export type Market = { key: string; name: string; group: string; cols: number; options: { label: string; odd: number }[] };

export function marketsFor(m: Match): Market[] {
  // Only display prices supplied by the data provider. Never generate fake markets.
  if (!m.odds || m.odds.some((odd) => !Number.isFinite(odd) || odd <= 1)) return [];
  return [{
    key: "1x2",
    name: "Résultat du match (1X2)",
    group: "Principaux",
    cols: 3,
    options: [
      { label: "1", odd: m.odds[0] },
      { label: "X", odd: m.odds[1] },
      { label: "2", odd: m.odds[2] },
    ],
  }];
}

export const leagueOf = (id: string, m?: Match): League =>
  leagues.find((l) => l.id === id) ?? m?.league ?? { id, name: "Football", country: "Monde", cc: "eu", logo: "" };
/** Built-in leagues first, then every other league present in the list, in order of appearance. */
export const leaguesIn = (list: Match[]): League[] => {
  const extra = new Map<string, League>();
  for (const m of list) if (!leagues.some((l) => l.id === m.leagueId) && !extra.has(m.leagueId)) extra.set(m.leagueId, leagueOf(m.leagueId, m));
  return [...leagues, ...extra.values()];
};
export const matchById = (_id: string): Match | undefined => undefined;
