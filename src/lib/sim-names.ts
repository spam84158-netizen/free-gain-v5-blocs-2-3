// Fictitious players for the activity feed: 270 first names x 200 initial/city pairs = 52 000 combinations.
const FIRST = "Kouassi Aya Yao Fatou Moussa Awa Ibrahim Mariam Koffi Adjoua Amani Aminata Abdoul Bintou Seydou Kadi Issa Salif Rokia Oumar Djeneba Brahima Assita Lassina Nafissatou Mamadou Hawa Souleymane Kadiatou Adama Ramatou Boubacar Fanta Cheick Mariame Drissa Safiatou Yacouba Aissata Bakary Ousmane Mamy Arouna Salimata Hamidou Fatim Karim Nadia Serge Prisca Didier Carine Hervé Sandrine Arnaud Laetitia Franck Mireille Patrick Estelle Christian Grâce Junior Bénédicte Olivier Rachelle Rodrigue Viviane Thierry Josiane Yannick Clarisse Wilfried Inès Arsène Danielle Romaric Edwige Eric Murielle Fabrice Nathalie Gildas Pélagie Guy Régine Ismaël Solange Jean Tatiana Kevin Ursule Landry Vanessa Marius Yolande Noël Zita Parfait Agathe Quentin Blandine Raoul Chantal Steve Delphine Thibaut Elodie Ulrich Félicité Valentin Gisèle William Henriette Xavier Irène Yves Jacqueline Zacharie Kelly Achille Lydie Bertin Madeleine Constant Nina Désiré Odile Emmanuel Pauline Florent Rosine Gaston Sylvie Hugues Thérèse Innocent Victoire Jacques Wendy Kader Yasmine Lamine Zeinab Malick Alima Nabil Batoul Omar Coumba Pape Dior Rachid Esther Sidiki Flora Tidiane Germaine Ulysse Hortense Victor Ida Wassim Judith Youssouf Kani Zakaria Léa Ange Maïmouna Boris Nene Cédric Ornella Dimitri Perpétue Elvis Raïssa Fulbert Sali Gautier Tenin Habib Uriel Igor Vicky Joël Wivine Kassim Yvette Léon Zénab Moïse Adèle Nestor Brigitte Octave Célestine Pacôme Dorcas Rémi Eulalie Samuel Fidèle Timothée Gaëlle Urbain Huguette Venance Isabelle Wilson Jeanne Yohan Kémi Zoumana Laure Mathias Mélanie Norbert Noëlla Ophélie Pierre Rose Sébastien Sara Tanguy Tina Ulrich Véro Albert Bella Cyrille Diane Emile Fifi Gérard Hélène Isaac Jade Abou Binta Calixte Dramane Edith Fousseni Gnagne Hadja Idriss Josué Kandia Loïc Massandjé Narcisse Ouattara Penda Roland Sita Tiémoko Valérie Wabi Yaya Zalissa Anicet Bamba Clémence Dao Erica".split(" ").filter((n, i, a) => a.indexOf(n) === i);
const CITIES = ["Abidjan", "Bouaké", "Dakar", "Lomé", "Cotonou", "Bamako", "Ouaga", "Yamoussoukro"];
const SUFFIX = CITIES.flatMap((c) => "ABCDEFGHIJKLMNOPRSTUVWYZ".split("").concat("K").map((l) => `${l}. · ${c}`));
export const SIM_NAME_COMBINATIONS = FIRST.length * SUFFIX.length;
export const simName = (r = Math.random) => `${FIRST[Math.floor(r() * FIRST.length)]} ${SUFFIX[Math.floor(r() * SUFFIX.length)]}`;

// ── Pool fixe de joueurs FICTIFS (démonstration) ─────────────────────────────────────────────
// 80 joueurs distincts (aucun prénom en double), le même sur le serveur et le navigateur pour éviter
// les écarts d'affichage (hydratation). Chaque jeu en tire un sous-ensemble différent.
export const SIM_POOL_SIZE = 80;
export const hashStr = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export const seeded = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const SIM_POOL: string[] = (() => {
  const r = seeded(20260101);
  const firsts = [...FIRST];
  for (let i = firsts.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [firsts[i], firsts[j]] = [firsts[j]!, firsts[i]!]; }
  const letters = "ABCDEFGHIJKLMNOPRSTUVWYZ";
  return firsts.slice(0, SIM_POOL_SIZE).map((f, i) => `${f} ${letters[Math.floor(r() * letters.length)]}. · ${CITIES[(i + Math.floor(r() * 3)) % CITIES.length]}`);
})();
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
/** `count` distinct pool players for a given tile/game; two different slugs get different (partly overlapping at most) sets. */
export function tilePlayers(slug: string, count = 6): string[] {
  const h = hashStr(slug);
  let step = 1 + (h % (SIM_POOL_SIZE - 1));
  while (gcd(step, SIM_POOL_SIZE) !== 1) step++;
  const start = Math.floor(h / 7) % SIM_POOL_SIZE;
  return Array.from({ length: Math.min(count, SIM_POOL_SIZE) }, (_, i) => SIM_POOL[(start + i * step) % SIM_POOL_SIZE]!);
}
/** `count` distinct random players (client side only, e.g. a crash round). */
export function distinctPlayers(count: number, r = Math.random): string[] {
  const a = [...SIM_POOL];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a.slice(0, Math.min(count, a.length));
}
export type SimEvent = { who: string; kind: "win" | "loss" | "bet" | "join"; stake: number; payout: number; mult: number; code: string };
const STAKES = [100, 200, 300, 500, 700, 1000, 1500, 2000, 2500, 3000, 5000, 7500, 10000, 15000, 25000];
/** One coherent fictitious round: payout = stake x multiplier (win), a loss pays 0, codes are unique-looking round ids. */
export function simEvent(r: () => number, who: string): SimEvent {
  const k = r();
  const stake = STAKES[Math.floor(Math.pow(r(), 1.6) * STAKES.length)]!;
  const code = `#${"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(r() * 32)]}${"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(r() * 32)]}${Math.floor(r() * 90 + 10)}${"ABCDEFGHJKLMNPQRSTUVWXYZ"[Math.floor(r() * 24)]}`;
  if (k < 0.08) return { who, kind: "join", stake: 0, payout: 0, mult: 0, code };
  if (k < 0.26) return { who, kind: "bet", stake, payout: 0, mult: 0, code };
  if (k < 0.62) { const mult = Math.round((1.05 + Math.pow(r(), 2.2) * 14) * 100) / 100; return { who, kind: "win", stake, payout: Math.floor(stake * mult), mult, code }; }
  return { who, kind: "loss", stake, payout: 0, mult: 0, code };
}
