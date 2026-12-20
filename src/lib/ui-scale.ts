/**
 * Taille de l'application (réglage du joueur, gardé sur l'appareil), comme le volume des sons :
 * 70 % (tout plus petit) à 130 % (tout plus grand), 100 % = taille normale.
 * Sur téléphone / tablette : on change la largeur de la « fenêtre » (balise viewport), tout le site suit.
 * Sur ordinateur : zoom de la page.
 */
export const UI_SCALE_KEY = "fg-ui-scale";
export const UI_SCALE_MIN = 70;
export const UI_SCALE_MAX = 130;
export const UI_SCALE_DEFAULT = 100;
export const UI_SCALE_STEP = 5;
const BASE_VIEWPORT = "width=device-width, initial-scale=1, viewport-fit=cover";

export const clampUiScale = (v: unknown) => {
  const n = Math.round(Number(v) / UI_SCALE_STEP) * UI_SCALE_STEP;
  return Number.isFinite(n) ? Math.min(UI_SCALE_MAX, Math.max(UI_SCALE_MIN, n)) : UI_SCALE_DEFAULT;
};
export const getUiScale = () => {
  try { const v = typeof window === "undefined" ? null : localStorage.getItem(UI_SCALE_KEY); return v === null ? UI_SCALE_DEFAULT : clampUiScale(v); } catch { return UI_SCALE_DEFAULT; }
};

function viewportFor(v: number) {
  if (v === UI_SCALE_DEFAULT) return BASE_VIEWPORT;
  const z = v / 100;
  const a = Math.min(screen.width, screen.height), b = Math.max(screen.width, screen.height);
  const landscape = window.innerWidth > window.innerHeight;
  const device = landscape ? b : a; // largeur de l'écran en px CSS, selon l'orientation
  return `width=${Math.round(device / z)}, initial-scale=${z}, viewport-fit=cover`;
}

/** Applique la taille choisie à la page. */
export function applyUiScale(value: number = getUiScale()) {
  if (typeof document === "undefined") return;
  const v = clampUiScale(value);
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  const touch = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  const root = document.documentElement;
  if (touch && meta) {
    root.style.removeProperty("zoom");
    const want = viewportFor(v);
    if (meta.getAttribute("content") !== want) meta.setAttribute("content", want);
  } else {
    if (meta && meta.getAttribute("content") !== BASE_VIEWPORT) meta.setAttribute("content", BASE_VIEWPORT);
    if (v === UI_SCALE_DEFAULT) root.style.removeProperty("zoom"); else root.style.setProperty("zoom", String(v / 100));
  }
}

/** Règle la taille (70 à 130 %), l'enregistre et l'applique tout de suite. */
export function setUiScale(value: number) {
  const v = clampUiScale(value);
  try { localStorage.setItem(UI_SCALE_KEY, String(v)); } catch { /* stockage indisponible */ }
  applyUiScale(v);
  return v;
}

/** À appeler une fois au démarrage : applique la taille, et la remet si la page réécrit la balise viewport ou si l'écran tourne. Renvoie la fonction d'arrêt. */
export function watchUiScale() {
  if (typeof document === "undefined") return () => {};
  applyUiScale();
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  const mo = meta ? new MutationObserver(() => applyUiScale()) : null;
  if (meta && mo) mo.observe(meta, { attributes: true, attributeFilter: ["content"] });
  const again = () => applyUiScale();
  window.addEventListener("orientationchange", again);
  window.addEventListener("resize", again);
  return () => { mo?.disconnect(); window.removeEventListener("orientationchange", again); window.removeEventListener("resize", again); };
}

/** Script exécuté avant le premier affichage : pas de « saut » de taille au chargement. */
export const UI_SCALE_BOOT_SCRIPT = `(function(){try{var v=parseInt(localStorage.getItem("${UI_SCALE_KEY}"),10);if(!(v>=${UI_SCALE_MIN}&&v<=${UI_SCALE_MAX})||v===100)return;var z=v/100,m=document.querySelector('meta[name="viewport"]');if(matchMedia("(pointer: coarse)").matches&&m){var a=Math.min(screen.width,screen.height),b=Math.max(screen.width,screen.height),d=window.innerWidth>window.innerHeight?b:a;m.setAttribute("content","width="+Math.round(d/z)+", initial-scale="+z+", viewport-fit=cover")}else{document.documentElement.style.zoom=String(z)}}catch(e){}})();`;
