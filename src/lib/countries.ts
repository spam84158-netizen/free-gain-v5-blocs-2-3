/**
 * Pays acceptés pour les dépôts et les retraits (numéro mobile money).
 * Pour retirer ou ajouter un pays, modifiez uniquement cette liste.
 * `digits` = nombre de chiffres du numéro local, sans l'indicatif.
 */
export type Country = { code: string; name: string; dial: string; digits: number; flag: string };
export const COUNTRIES: Country[] = [
  { code: "CI", name: "Côte d'Ivoire", dial: "225", digits: 10, flag: "🇨🇮" },
  { code: "SN", name: "Sénégal", dial: "221", digits: 9, flag: "🇸🇳" },
  { code: "ML", name: "Mali", dial: "223", digits: 8, flag: "🇲🇱" },
  { code: "BF", name: "Burkina Faso", dial: "226", digits: 8, flag: "🇧🇫" },
  { code: "BJ", name: "Bénin", dial: "229", digits: 10, flag: "🇧🇯" },
  { code: "TG", name: "Togo", dial: "228", digits: 8, flag: "🇹🇬" },
  { code: "GN", name: "Guinée", dial: "224", digits: 9, flag: "🇬🇳" },
];
export const DEFAULT_COUNTRY = COUNTRIES[0]!;
export const countryByCode = (code: string) => COUNTRIES.find((c) => c.code === code) ?? DEFAULT_COUNTRY;
/** Chiffres seulement, limités à la longueur du pays. */
export const cleanLocalPhone = (v: string, c: Country) => v.replace(/\D/g, "").slice(0, c.digits);
/** Numéro enregistré : 10 chiffres locaux pour la Côte d'Ivoire (comme avant), « +indicatif… » pour les autres pays. */
export const storedPhone = (local: string, c: Country) => (c.code === "CI" ? local : `+${c.dial}${local}`);
/** Faux pour un ancien numéro d'un pays qui n'est plus accepté. */
export const isAllowedPhone = (p: string) => !p.startsWith("+") || COUNTRIES.some((c) => p.startsWith(`+${c.dial}`));
/** Affichage lisible : « +225 07 00 00 00 00 » ou « +221 77 123 45 67 ». */
export function showStoredPhone(p: string): string {
  if (/^\d{10}$/.test(p)) return `+225 ${p.replace(/(\d{2})(?=\d)/g, "$1 ")}`;
  if (p.startsWith("+")) {
    const c = COUNTRIES.find((x) => p.startsWith(`+${x.dial}`));
    if (c) return `+${c.dial} ${p.slice(c.dial.length + 1).replace(/(\d{2})(?=\d)/g, "$1 ")}`;
  }
  return p;
}
