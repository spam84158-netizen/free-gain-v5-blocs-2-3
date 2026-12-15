/** Couleurs d'application proposées à l'utilisateur. « noir » est la couleur par défaut. */
export const THEMES = [
  { id: "noir", label: "Noir", swatch: "#141416", bar: "#0b0b0c", dark: true },
  { id: "blanc", label: "Blanc", swatch: "#ffffff", bar: "#fbfaf7", dark: false },
  { id: "bleu", label: "Bleu", swatch: "#1d3fae", bar: "#0d1b3f", dark: true },
  { id: "vert", label: "Vert", swatch: "#15803d", bar: "#0c2a1e", dark: true },
  { id: "jaune", label: "Jaune", swatch: "#f6d63a", bar: "#f6e36a", dark: false },
  { id: "creme", label: "Crème", swatch: "#fff7ea", bar: "#fff7ea", dark: false },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];
export const DEFAULT_THEME: ThemeId = "noir";
export const THEME_KEY = "fg-theme";

/** Accepte aussi les anciennes valeurs enregistrées (« dark » / « light »). */
export function normalizeTheme(value: unknown): ThemeId {
  if (value === "dark") return "noir";
  if (value === "light") return "blanc";
  return THEMES.find((t) => t.id === value)?.id ?? DEFAULT_THEME;
}

export const themeInfo = (id: ThemeId) => THEMES.find((t) => t.id === id) ?? THEMES[0];

/** Applique la couleur à toute l'application, barre du navigateur comprise. */
export function applyTheme(id: ThemeId) {
  if (typeof document === "undefined") return;
  const t = themeInfo(id);
  const root = document.documentElement;
  root.dataset["theme"] = t.id;
  root.classList.toggle("dark", t.dark);
  root.classList.toggle("light", !t.dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t.bar);
  try { localStorage.setItem(THEME_KEY, t.id); } catch { /* stockage indisponible */ }
}

/** Exécuté avant le premier affichage pour éviter un éclair de mauvaise couleur. */
export const THEME_BOOT_SCRIPT = `(function(){try{var d=document.documentElement,t=localStorage.getItem("${THEME_KEY}");var ok={noir:1,blanc:0,bleu:1,vert:1,jaune:0,creme:0};if(!(t in ok))t="${DEFAULT_THEME}";d.dataset.theme=t;d.classList.toggle("dark",!!ok[t]);d.classList.toggle("light",!ok[t])}catch(e){}})();`;
