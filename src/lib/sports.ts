// Demo fixtures. Crests come from a public football media CDN (real club logos).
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
  minute?: number | undefined; score?: [number, number] | undefined; odds: [number, number, number]; markets: number; day: "today" | "tomorrow";
  /** Set for real fixtures from leagues outside the built-in list. */
  league?: League | undefined;
};

let i = 0;
const M = (leagueId: string, home: Team, away: Team, time: string, odds: [number, number, number], live?: { minute: number; score: [number, number] }, day: "today" | "tomorrow" = "today"): Match => ({
  id: `m${++i}`, leagueId, home, away, time, odds, live: !!live, minute: live?.minute, score: live?.score, markets: 120 + Math.floor((i * 37) % 260), day,
});

const t = teams;
export const matches: Match[] = [
  M("ucl", t.rma, t.mci, "21:00", [2.45, 3.6, 2.7], { minute: 63, score: [1, 1] }),
  M("ucl", t.bay, t.psg, "21:00", [2.05, 3.75, 3.3], { minute: 58, score: [2, 0] }),
  M("ucl", t.int, t.ars, "18:45", [2.6, 3.2, 2.75]),
  M("pl", t.liv, t.che, "17:30", [1.72, 4.0, 4.5], { minute: 34, score: [0, 1] }),
  M("pl", t.mun, t.tot, "20:00", [2.3, 3.5, 2.95]),
  M("pl", t.ars, t.mci, "16:00", [2.55, 3.4, 2.7], undefined, "tomorrow"),
  M("liga", t.bar, t.atm, "21:00", [1.95, 3.7, 3.8]),
  M("liga", t.sev, t.rma, "18:30", [4.8, 4.1, 1.66], undefined, "tomorrow"),
  M("l1", t.psg, t.om, "20:45", [1.45, 4.8, 6.4], { minute: 12, score: [0, 0] }),
  M("l1", t.ol, t.mon, "19:00", [2.4, 3.5, 2.8]),
  M("l1", t.lil, t.ol, "15:00", [2.1, 3.3, 3.5], undefined, "tomorrow"),
  M("sa", t.juv, t.acm, "20:45", [2.25, 3.2, 3.3]),
  M("sa", t.nap, t.rom, "18:00", [1.9, 3.5, 4.1], { minute: 77, score: [2, 2] }),
  M("bl", t.bvb, t.lev, "18:30", [2.6, 3.8, 2.45]),
  M("bl", t.rbl, t.bay, "15:30", [3.9, 4.0, 1.8], undefined, "tomorrow"),
  M("can", t.civ, t.sen, "19:00", [2.35, 3.0, 3.2], { minute: 41, score: [1, 0] }),
  M("can", t.mar, t.nga, "17:00", [1.85, 3.3, 4.4]),
  M("can", t.cmr, t.egy, "20:00", [2.5, 3.0, 2.9], undefined, "tomorrow"),
];

export type Selection = { id: string; matchId: string; label: string; market: string; odd: number; matchName: string };
export type Market = { key: string; name: string; group: string; cols: number; options: { label: string; odd: number }[] };

// Deterministic pseudo-random per match so markets stay stable.
function seeded(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) % 1000) / 1000;
}
const r2 = (n: number) => Math.max(1.01, Math.round(n * 100) / 100);

export function marketsFor(m: Match): Market[] {
  const rnd = seeded(m.id);
  const [h, d, a] = m.odds;
  const p = (o: number) => 1 / o;
  const goals = [0.5, 1.5, 2.5, 3.5, 4.5].map((g) => {
    const over = r2(1 + g * g * 0.28 + rnd() * 0.2);
    return { g, over, under: r2(1 / Math.max(0.05, 1 - 1 / over) * 0.94) };
  });
  const exact: { label: string; odd: number }[] = [];
  for (let x = 0; x <= 4; x++) for (let y = 0; y <= 4; y++) {
    const base = 6 + (x + y) * (x + y) * 2.2 + Math.abs(x - y) * 3;
    const bias = x > y ? h / 2.2 : x < y ? a / 2.2 : d / 3.2;
    exact.push({ label: `${x}-${y}`, odd: r2(base * bias + rnd() * 2) });
  }
  return [
    { key: "1x2", name: "Résultat du match (1X2)", group: "Principaux", cols: 3, options: [{ label: "1", odd: h }, { label: "X", odd: d }, { label: "2", odd: a }] },
    { key: "dc", name: "Double chance", group: "Principaux", cols: 3, options: [
      { label: "1X", odd: r2(1 / (p(h) + p(d)) * 0.95) }, { label: "12", odd: r2(1 / (p(h) + p(a)) * 0.95) }, { label: "X2", odd: r2(1 / (p(d) + p(a)) * 0.95) }] },
    { key: "dnb", name: "Remboursé si match nul", group: "Principaux", cols: 2, options: [{ label: m.home.name, odd: r2(h * 0.72) }, { label: m.away.name, odd: r2(a * 0.72) }] },
    { key: "btts", name: "Les deux équipes marquent", group: "Buts", cols: 2, options: [{ label: "Oui", odd: r2(1.7 + rnd() * 0.3) }, { label: "Non", odd: r2(1.95 + rnd() * 0.3) }] },
    ...goals.map((g) => ({ key: `ou${g.g}`, name: `Total buts — ${g.g}`, group: "Buts", cols: 2, options: [{ label: `Plus de ${g.g}`, odd: g.over }, { label: `Moins de ${g.g}`, odd: g.under }] })),
    { key: "ht", name: "Mi-temps — Résultat", group: "Mi-temps", cols: 3, options: [{ label: "1", odd: r2(h * 1.35) }, { label: "X", odd: r2(2.05 + rnd() * 0.3) }, { label: "2", odd: r2(a * 1.35) }] },
    { key: "htft", name: "Mi-temps / Fin de match", group: "Mi-temps", cols: 3, options: ["1/1", "1/X", "1/2", "X/1", "X/X", "X/2", "2/1", "2/X", "2/2"].map((l, k) => ({ label: l, odd: r2([h * 1.6, 15, 28, h * 2.6, d * 1.5, a * 2.6, 30, 15, a * 1.6][k] ?? 10) })) },
    { key: "hcp", name: "Handicap européen", group: "Handicaps", cols: 3, options: [
      { label: "1 (-1)", odd: r2(h * 1.9) }, { label: "X (-1)", odd: r2(3.9 + rnd()) }, { label: "2 (+1)", odd: r2(a * 0.55) },
      { label: "1 (+1)", odd: r2(h * 0.5) }, { label: "X (+1)", odd: r2(4.2 + rnd()) }, { label: "2 (-1)", odd: r2(a * 2.1) }] },
    { key: "ah", name: "Handicap asiatique", group: "Handicaps", cols: 2, options: [{ label: `${m.home.name} -0.5`, odd: h }, { label: `${m.away.name} +0.5`, odd: r2(1 / Math.max(0.05, 1 - 1 / h)) }, { label: `${m.home.name} -1.5`, odd: r2(h * 2) }, { label: `${m.away.name} +1.5`, odd: r2(1.25 + rnd() * 0.2) }] },
    { key: "cs", name: "Score exact", group: "Scores", cols: 3, options: exact },
    { key: "fg", name: "Première équipe à marquer", group: "Buts", cols: 3, options: [{ label: m.home.name, odd: r2(h * 0.85) }, { label: "Aucun but", odd: r2(9 + rnd() * 4) }, { label: m.away.name, odd: r2(a * 0.85) }] },
    { key: "oe", name: "Total buts pair / impair", group: "Buts", cols: 2, options: [{ label: "Pair", odd: 1.9 }, { label: "Impair", odd: 1.9 }] },
    { key: "corners", name: "Corners — 9.5", group: "Corners & cartons", cols: 2, options: [{ label: "Plus de 9.5", odd: r2(1.8 + rnd() * 0.3) }, { label: "Moins de 9.5", odd: r2(1.85 + rnd() * 0.3) }] },
    { key: "cards", name: "Cartons — 4.5", group: "Corners & cartons", cols: 2, options: [{ label: "Plus de 4.5", odd: r2(2 + rnd() * 0.3) }, { label: "Moins de 4.5", odd: r2(1.7 + rnd() * 0.2) }] },
    { key: "wtn", name: "Gagne sans encaisser", group: "Principaux", cols: 2, options: [{ label: m.home.name, odd: r2(h * 1.9) }, { label: m.away.name, odd: r2(a * 1.9) }] },
  ];
}

export const leagueOf = (id: string, m?: Match): League =>
  leagues.find((l) => l.id === id) ?? m?.league ?? { id, name: "Football", country: "Monde", cc: "eu", logo: "" };
/** Built-in leagues first, then every other league present in the list, in order of appearance. */
export const leaguesIn = (list: Match[]): League[] => {
  const extra = new Map<string, League>();
  for (const m of list) if (!leagues.some((l) => l.id === m.leagueId) && !extra.has(m.leagueId)) extra.set(m.leagueId, leagueOf(m.leagueId, m));
  return [...leagues, ...extra.values()];
};
export const matchById = (id: string) => matches.find((m) => m.id === id);
