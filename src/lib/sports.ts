// Football display types and league metadata.
import { marketDefs } from "./odds-engine";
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
  /** Coup d'envoi (date ISO). */
  start?: string | undefined;
  /** Set for real fixtures from leagues outside the built-in list. */
  league?: League | undefined;
  /** Identifiant ESPN de la compétition (sert à charger les stats du match). */
  espnLeague?: string | undefined;
  /** Lien public de la rencontre (suivi en direct sur ESPN). */
  url?: string | undefined;
  /** "source" = cotes du fournisseur ; "maison" = cotes fixées par l'administrateur ; "freegain" = cotes produites par le générateur Free Gain. */
  oddsFrom?: "source" | "maison" | "freegain" | undefined;
  /** Cotes générées côté serveur, marché par marché (null = option suspendue), avec la version des réglages et les limites appliquées. */
  gen?: { v: number; min: number; max: number; mk: Record<string, (number | null)[]> } | undefined;
};

// Live fixtures are loaded exclusively from the server-side data provider.
/** Fiche de la rencontre gardée dans le coupon au moment du pari (données du fournisseur sportif). */
export type SelectionEvent = { home: string; away: string; homeLogo: string; awayLogo: string; league: string; start: string };
export type Selection = { id: string; matchId: string; label: string; market: string; odd: number; matchName: string; ev?: SelectionEvent | undefined };
/** odd = null : sélection suspendue (événement trop probable, la cote minimale donnerait un avantage au joueur). */
export type Market = { key: string; name: string; group: string; cols: number; options: { label: string; odd: number | null }[] };

/** Règle Free Gain : toutes les cotes affichées et jouées sont comprises entre 1,02 et 9. */
export const MIN_ODD = 1.02;
export const MAX_ODD = 9;
export const capOdd = (o: number) => Math.min(MAX_ODD, Math.max(MIN_ODD, Math.round(o * 100) / 100));
export const validOdds = (o?: readonly number[]): o is [number, number, number] => !!o && o.length === 3 && o.every((x) => Number.isFinite(x) && x > 1);
const MARGIN = 0.93;
/** Cote de maison pour une probabilité p ; null si p > 90 % (1,02 × p dépasserait 0,92 : trop proche du seuil de rentabilité pour le joueur). */
const price = (p: number): number | null => (p > 0.9 || !(p > 0) ? null : capOdd(MARGIN / p));
const poisson = (l: number, k: number) => { let t = Math.exp(-l), s = t; for (let i = 1; i <= k; i++) { t *= l / i; s += t; } return s; };
const pmf = (l: number, n = 10) => { const out = [Math.exp(-l)]; for (let k = 1; k <= n; k++) out.push(out[k - 1]! * l / k); return out; };

/** 1X2 vient du fournisseur ou de l'admin ; tous les autres marchés en sont dérivés. */
export function marketsFor(m: Match): Market[] {
  if (m.gen) {
    const mk = m.gen.mk;
    return marketDefs(m.home.name, m.away.name).filter((d) => mk[d.key])
      .map((d) => ({ key: d.key, name: d.name, group: d.group, cols: d.cols, options: d.labels.map((label, i) => ({ label, odd: mk[d.key]?.[i] ?? null })) }));
  }
  if (!validOdds(m.odds)) return [];
  const inv = m.odds.map((o) => 1 / o); const sum = inv[0]! + inv[1]! + inv[2]!;
  const [p1, px, p2] = inv.map((v) => v / sum) as [number, number, number];
  const goals = Math.min(3.6, Math.max(1.8, 2.6 * Math.pow(0.27 / Math.max(px, 0.05), 0.8)));
  const share = Math.min(0.85, Math.max(0.15, 0.5 + (p1 - p2) * 0.6));
  const lh = goals * share, la = goals - lh;
  const btts = (1 - Math.exp(-lh)) * (1 - Math.exp(-la));
  const ph = pmf(lh), pa = pmf(la);
  // Probabilité d'un écart (domicile - extérieur) vérifiant une condition.
  const diff = (ok: (d: number) => boolean) => { let t = 0; ph.forEach((a, i) => pa.forEach((b, j) => { if (ok(i - j)) t += a * b; })); return t; };
  const totals = [0.5, 1.5, 2.5, 3.5, 4.5].map((line) => { const under = poisson(goals, Math.floor(line)); return { line, under, over: 1 - under }; });
  const even = (1 + Math.exp(-2 * goals)) / 2;
  const teamTot = (l: number, line: number) => { const u = poisson(l, Math.floor(line)); return { over: 1 - u, under: u }; };
  const hcp = (n: number) => [diff((d) => d - n > 0), diff((d) => d - n === 0), diff((d) => d - n < 0)] as const;
  const [hw, hd, hl] = hcp(1), [aw, ad, al] = hcp(-1);
  const o = (label: string, p: number) => ({ label, odd: price(p) });
  const mkt = (key: string, name: string, group: string, cols: number, options: Market["options"]): Market => ({ key, name, group, cols, options });
  return [
    mkt("1x2", "Résultat du match (1X2)", "Principaux", 3, [
      { label: "1", odd: capOdd(m.odds[0]) }, { label: "X", odd: capOdd(m.odds[1]) }, { label: "2", odd: capOdd(m.odds[2]) } ]),
    mkt("dc", "Double chance", "Principaux", 3, [o("1X", p1 + px), o("12", p1 + p2), o("X2", px + p2)]),
    mkt("dnb", "Remboursé si match nul", "Principaux", 2, [o("1", p1 / (1 - px)), o("2", p2 / (1 - px))]),
    mkt("btts", "Les deux équipes marquent", "Buts", 2, [o("Oui", btts), o("Non", 1 - btts)]),
    ...totals.map((t) => mkt(`ou${t.line}`, `Total de buts ${t.line}`, "Buts", 2, [o(`Plus de ${t.line}`, t.over), o(`Moins de ${t.line}`, t.under)])),
    mkt("oe", "Total de buts pair / impair", "Buts", 2, [o("Pair", even), o("Impair", 1 - even)]),
    ...[[`${m.home.name}`, lh, "th"], [`${m.away.name}`, la, "ta"]].flatMap(([n, l, k]) => [0.5, 1.5].map((line) => {
      const t = teamTot(l as number, line);
      return mkt(`${k}${line}`, `Total ${n as string} ${line}`, "Équipes", 2, [o(`Plus de ${line}`, t.over), o(`Moins de ${line}`, t.under)]);
    })),
    mkt("h1", `Handicap ${m.home.name} (−1)`, "Handicaps", 3, [o("1 (−1)", hw), o("X (−1)", hd), o("2 (+1)", hl)]),
    mkt("h2", `Handicap ${m.away.name} (−1)`, "Handicaps", 3, [o("1 (+1)", aw), o("X (+1)", ad), o("2 (−1)", al)]),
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
export const matchById = (_id: string): Match | undefined => undefined;
