// Générateur de cotes Free Gain (football).
// Module pur, sans accès réseau : le serveur l'utilise pour produire les cotes affichées et pour
// revérifier chaque sélection au moment du pari. Les données sportives (équipes, score, minute,
// cotes du fournisseur) ne servent que de SIGNAL : elles ne sont jamais affichées telles quelles.
import type { Match } from "./sports";

export type OddsConfig = {
  /** Génération personnalisée activée : les cotes du fournisseur ne sont plus jamais affichées. */
  enabled: boolean;
  /** "reference" : les cotes gravitent autour de la cote de référence ; "range" : elles se répartissent dans [min, max]. */
  mode: "reference" | "range";
  reference: number;
  min: number;
  max: number;
  /** Valeurs de référence (échelle). Avec `snap`, chaque cote générée prend l'une de ces valeurs. */
  values: number[];
  snap: boolean;
  /** 0 = presque la même cote partout ; 100 = écarts maximaux entre favori et outsider. */
  sensitivity: number;
  /** Ne propose jamais une cote plus généreuse que la chance réelle ; ferme l'option si même la cote minimale le serait. */
  protect: boolean;
  /** Numéro de version, incrémenté par la base à chaque enregistrement (traçabilité). */
  version: number;
  updated_at?: string | undefined;
};

export const DEFAULT_ODDS_CONFIG: OddsConfig = {
  enabled: false, mode: "range", reference: 1.5, min: 1.02, max: 3,
  values: [1.02, 1.03, 1.05, 1.1, 1.2, 1.5, 2, 3], snap: false, sensitivity: 50, protect: true, version: 0,
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const num = (v: unknown, d: number) => { const n = typeof v === "string" ? Number(v.replace(",", ".")) : Number(v); return Number.isFinite(n) ? n : d; };

/** Rend une configuration toujours cohérente (1,01 ≤ min ≤ max ≤ 1000, référence dans l'intervalle). */
export function normalizeConfig(raw: unknown): OddsConfig {
  const c = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_ODDS_CONFIG;
  const min = r2(clamp(num(c["min"], d.min), 1.01, 1000));
  const max = r2(clamp(num(c["max"], d.max), min, 1000));
  const list = Array.isArray(c["values"]) ? c["values"] : d.values;
  const values = [...new Set(list.map((v) => r2(num(v, NaN))).filter((v) => Number.isFinite(v) && v >= 1.01 && v <= 1000))].sort((a, b) => a - b).slice(0, 40);
  const upd = typeof c["updated_at"] === "string" ? { updated_at: c["updated_at"] } : {};
  return {
    enabled: c["enabled"] === true,
    mode: c["mode"] === "reference" ? "reference" : "range",
    reference: r2(clamp(num(c["reference"], d.reference), min, max)),
    min, max, values,
    snap: c["snap"] === true,
    sensitivity: Math.round(clamp(num(c["sensitivity"], d.sensitivity), 0, 100)),
    protect: c["protect"] !== false,
    version: Math.max(0, Math.floor(num(c["version"], 0))),
    ...upd,
  };
}

/**
 * Cote Free Gain d'une option de probabilité p dans un marché à n options.
 * Le résultat est TOUJOURS dans [min, max] ; null = option suspendue (règle de protection).
 */
export function priceOption(p: number, n: number, cfg: OddsConfig): number | null {
  // Résultat impossible ou déjà acquis (ex. « plus de 0,5 but » alors qu'un but est marqué) : option fermée.
  if (!(p > 0.0005) || !Number.isFinite(p) || p > 0.995) return null;
  const q = p;
  const k = cfg.sensitivity / 100;
  let odd: number;
  if (cfg.mode === "reference") {
    // p = 1/n (option « moyenne » du marché) donne exactement la cote de référence.
    odd = cfg.reference * Math.pow(1 / n / q, k);
  } else {
    // Répartition géométrique dans l'intervalle : très probable → min, très improbable → max.
    const e = clamp(0.5 + (0.5 - q) * 2 * k, 0, 1);
    odd = cfg.min * Math.pow(cfg.max / cfg.min, e);
  }
  // Protection : jamais plus généreux que la chance réelle moins la marge de la maison (7 %).
  const cap = cfg.protect ? clamp(0.93 / q, cfg.min, cfg.max) : cfg.max;
  odd = clamp(odd, cfg.min, cap);
  if (cfg.snap) {
    const inRange = cfg.values.filter((v) => v >= cfg.min && v <= cfg.max);
    const ladder = inRange.filter((v) => v <= cap);
    if (ladder.length) odd = ladder.reduce((best, v) => (Math.abs(Math.log(v / odd)) < Math.abs(Math.log(best / odd)) ? v : best), ladder[0]!);
    else if (inRange.length) return null;
  }
  odd = clamp(r2(odd), cfg.min, cfg.max);
  if (cfg.protect && odd * q > 1) return null;
  return odd;
}

export type MatchInput = {
  id: string; home: string; away: string; live?: boolean | undefined; minute?: number | undefined;
  score?: readonly [number, number] | undefined; provider?: readonly number[] | undefined;
};
export type MatchModel = {
  /** D'où vient l'estimation des forces : cotes du fournisseur (signal) ou estimation interne. */
  source: "fournisseur" | "estimation";
  /** Buts encore attendus pour chaque équipe. */
  lambda: [number, number];
  probs: Record<string, number[]>;
};

const validTriple = (o?: readonly number[]): o is readonly [number, number, number] => !!o && o.length === 3 && o.every((x) => Number.isFinite(x) && x > 1);
const pmf = (l: number, n = 10) => { const out = [Math.exp(-l)]; for (let k = 1; k <= n; k++) out.push((out[k - 1]! * l) / k); return out; };
const hash01 = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 100000) / 100000; };

/** Probabilité qu'une condition sur le score final (domicile, extérieur) soit vraie. */
function scorer(lh: number, la: number, base: readonly [number, number]) {
  const ph = pmf(lh), pa = pmf(la);
  return (ok: (h: number, a: number) => boolean) => {
    let t = 0;
    for (let i = 0; i < ph.length; i++) for (let j = 0; j < pa.length; j++) if (ok(base[0] + i, base[1] + j)) t += ph[i]! * pa[j]!;
    return Math.min(1, t);
  };
}

/** Modèle d'une rencontre : forces des équipes, score et temps restant → probabilité de chaque option. */
export function buildModel(m: MatchInput): MatchModel {
  const live = !!m.live && !!m.score;
  const base: readonly [number, number] = live ? m.score! : [0, 0];
  const left = live ? clamp((95 - (m.minute ?? 1)) / 95, 0.03, 1) : 1;
  let goals: number, share: number, source: MatchModel["source"];
  if (validTriple(m.provider)) {
    source = "fournisseur";
    const inv = m.provider.map((o) => 1 / o); const sum = inv[0]! + inv[1]! + inv[2]!;
    const p1 = inv[0]! / sum, px = inv[1]! / sum, p2 = inv[2]! / sum;
    goals = live ? 2.6 : clamp(2.6 * Math.pow(0.27 / Math.max(px, 0.05), 0.8), 1.8, 3.6);
    // Part de buts du club à domicile : celle qui reproduit l'écart favori/outsider, compte tenu du score et du temps restant.
    let lo = 0.08, hi = 0.92;
    for (let i = 0; i < 14; i++) {
      const s = (lo + hi) / 2;
      const pr = scorer(goals * left * s, goals * left * (1 - s), base);
      if (pr((h, a) => h > a) - pr((h, a) => h < a) < p1 - p2) lo = s; else hi = s;
    }
    share = (lo + hi) / 2;
  } else {
    // Aucun signal extérieur : avantage du terrain + profil propre à la rencontre (stable d'un chargement à l'autre).
    source = "estimation";
    goals = 2.3 + 0.7 * hash01(`${m.id}|${m.home}`);
    share = 0.42 + 0.26 * hash01(`${m.away}|${m.id}`);
  }
  const lh = goals * left * share, la = goals * left * (1 - share);
  const pr = scorer(lh, la, base);
  const p1 = pr((h, a) => h > a), px = pr((h, a) => h === a), p2 = pr((h, a) => h < a);
  const two = (p: number) => [p, 1 - p];
  const probs: Record<string, number[]> = {
    "1x2": [p1, px, p2],
    dc: [p1 + px, p1 + p2, px + p2],
    dnb: px < 0.999 ? [p1 / (1 - px), p2 / (1 - px)] : [0, 0],
    btts: two(pr((h, a) => h > 0 && a > 0)),
    oe: two(pr((h, a) => (h + a) % 2 === 0)),
    h1: [pr((h, a) => h - a > 1), pr((h, a) => h - a === 1), pr((h, a) => h - a < 1)],
    h2: [pr((h, a) => h - a > -1), pr((h, a) => h - a === -1), pr((h, a) => h - a < -1)],
  };
  for (const line of [0.5, 1.5, 2.5, 3.5, 4.5]) probs[`ou${line}`] = two(pr((h, a) => h + a > line));
  for (const line of [0.5, 1.5]) { probs[`th${line}`] = two(pr((h) => h > line)); probs[`ta${line}`] = two(pr((_h, a) => a > line)); }
  // Paris par mi-temps : proposés avant le match seulement (45 % des buts en 1re, 55 % en 2e).
  if (!live) for (const [p, part] of [["p1", 0.45], ["p2", 0.55]] as const) {
    const q = scorer(lh * part, la * part, [0, 0]);
    const w = q((h, a) => h > a), x = q((h, a) => h === a), l = q((h, a) => h < a);
    Object.assign(probs, { [`${p}.1x2`]: [w, x, l], [`${p}.dc`]: [w + x, w + l, x + l], [`${p}.btts`]: two(q((h, a) => h > 0 && a > 0)) });
    for (const line of [0.5, 1.5, 2.5]) probs[`${p}.ou${line}`] = two(q((h, a) => h + a > line));
  }
  return { source, lambda: [r2(lh), r2(la)], probs };
}

export type MarketDef = { key: string; name: string; group: string; cols: number; labels: string[] };
/** Liste des marchés proposés (noms et options). Les cotes viennent du générateur, jamais d'ici. */
export function marketDefs(home: string, away: string): MarketDef[] {
  const d = (key: string, name: string, group: string, labels: string[]): MarketDef => ({ key, name, group, cols: labels.length, labels });
  const ou = (line: number) => [`Plus de ${line}`, `Moins de ${line}`];
  return [
    d("1x2", "Résultat du match (1X2)", "Principaux", ["1", "X", "2"]),
    d("dc", "Double chance", "Principaux", ["1X", "12", "X2"]),
    d("dnb", "Remboursé si match nul", "Principaux", ["1", "2"]),
    d("btts", "Les deux équipes marquent", "Buts", ["Oui", "Non"]),
    ...[0.5, 1.5, 2.5, 3.5, 4.5].map((l) => d(`ou${l}`, `Total de buts ${l}`, "Buts", ou(l))),
    d("oe", "Total de buts pair / impair", "Buts", ["Pair", "Impair"]),
    ...([["th", home], ["ta", away]] as const).flatMap(([k, n]) => [0.5, 1.5].map((l) => d(`${k}${l}`, `Total ${n} ${l}`, "Équipes", ou(l)))),
    d("h1", `Handicap ${home} (−1)`, "Handicaps", ["1 (−1)", "X (−1)", "2 (+1)"]),
    d("h2", `Handicap ${away} (−1)`, "Handicaps", ["1 (+1)", "X (+1)", "2 (−1)"]),
    ...([["p1", "1re mi-temps"], ["p2", "2e mi-temps"]] as const).flatMap(([p, g]) => [
      d(`${p}.1x2`, `Résultat ${g}`, g, ["1", "X", "2"]),
      d(`${p}.dc`, `Double chance ${g}`, g, ["1X", "12", "X2"]),
      d(`${p}.btts`, `Les deux équipes marquent (${g})`, g, ["Oui", "Non"]),
      ...[0.5, 1.5, 2.5].map((l) => d(`${p}.ou${l}`, `Total de buts ${l} (${g})`, g, ou(l))),
    ]),
  ];
}

export type GeneratedOdds = { mk: Record<string, (number | null)[]>; model: MatchModel };
/** Toutes les cotes Free Gain d'une rencontre, marché par marché. */
export function generateOdds(m: MatchInput, cfg: OddsConfig): GeneratedOdds {
  const model = buildModel(m);
  const mk: Record<string, (number | null)[]> = {};
  for (const [key, ps] of Object.entries(model.probs)) mk[key] = ps.map((p) => (m.live && (p > 0.998 || p < 0.002) ? null : priceOption(p, ps.length, cfg)));
  return { mk, model };
}

/** Rencontre telle que lue chez le fournisseur : `provider` reste côté serveur et n'est jamais envoyé au joueur. */
export type Fixture = Match & { provider?: [number, number, number] | undefined; leagueName?: string | undefined };
const inputOf = (f: Fixture): MatchInput => ({ id: f.id, home: f.home.name, away: f.away.name, live: f.live, minute: f.minute, score: f.score, provider: f.provider });
export const fixtureInput = inputOf;

/**
 * Transforme les rencontres du fournisseur en rencontres affichables.
 * - cfg = null (réglages illisibles) : aucune cote, plutôt que de laisser passer celles du fournisseur.
 * - générateur désactivé : ancien fonctionnement (cotes du fournisseur).
 * - générateur activé : toutes les rencontres reçoivent des cotes Free Gain ; celles du fournisseur disparaissent.
 */
export function applyEngine(list: Fixture[], cfg: OddsConfig | null): Match[] {
  return list.map((f): Match => {
    const { provider, leagueName: _ln, ...sport } = f;
    if (!cfg) return { ...sport, odds: undefined, oddsFrom: undefined, markets: 0 };
    if (!cfg.enabled) return { ...sport, odds: provider, oddsFrom: provider ? "source" : undefined, markets: provider ? 16 : 0 };
    const { mk } = generateOdds(inputOf(f), cfg);
    const x = mk["1x2"] ?? [];
    return {
      ...sport, oddsFrom: "freegain", odds: [x[0] ?? 0, x[1] ?? 0, x[2] ?? 0],
      markets: Object.keys(mk).length, gen: { v: cfg.version, min: cfg.min, max: cfg.max, mk },
    };
  });
}

/** Retrouve marché et option à partir de l'identifiant d'une sélection : `${matchId}-${clé}-${libellé}`. */
export function findOption(f: Fixture, selId: string): { key: string; index: number } | null {
  if (!selId.startsWith(`${f.id}-`)) return null;
  const rest = selId.slice(f.id.length + 1);
  const cut = rest.indexOf("-");
  if (cut < 1) return null;
  const key = rest.slice(0, cut), label = rest.slice(cut + 1);
  const def = marketDefs(f.home.name, f.away.name).find((d) => d.key === key);
  const index = def ? def.labels.indexOf(label) : -1;
  return index < 0 ? null : { key, index };
}
