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
const LOCK = "user-scalable=no, viewport-fit=cover";
const BASE_VIEWPORT = `width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, ${LOCK}`;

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
  const landscape = screen.orientation?.type?.startsWith("landscape") ?? window.innerWidth > window.innerHeight;
  const device = landscape ? b : a; // largeur de l'écran en px CSS, selon l'orientation
  return `width=${Math.round(device / z)}, initial-scale=${z}, minimum-scale=${z}, maximum-scale=${z}, ${LOCK}`;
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

/** Au retour dans l'appli, Android peut revenir à la taille normale alors que la balise n'a pas changé :
 *  on la remplace par une neuve pour obliger le navigateur à réappliquer la taille choisie. */
function forceUiScale() {
  if (getUiScale() === UI_SCALE_DEFAULT) return applyUiScale();
  const old = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (old && matchMedia("(pointer: coarse)").matches) {
    const fresh = document.createElement("meta");
    fresh.name = "viewport";
    fresh.content = BASE_VIEWPORT;
    old.replaceWith(fresh);
    requestAnimationFrame(() => requestAnimationFrame(() => applyUiScale()));
  } else applyUiScale();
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
  let timers: number[] = [];
  const back = () => {
    if (document.visibilityState !== "visible") return;
    timers.forEach(clearTimeout);
    // Plusieurs essais : certains téléphones mettent un moment à reprendre.
    timers = [0, 350, 1200].map((ms) => window.setTimeout(forceUiScale, ms));
  };
  window.addEventListener("pageshow", back);
  window.addEventListener("focus", back);
  document.addEventListener("visibilitychange", back);
  // iPhone ignore user-scalable=no : on bloque le geste de pincement (le défilement reste libre).
  const noPinch = (e: Event) => e.preventDefault();
  document.addEventListener("gesturestart", noPinch, { passive: false });
  return () => { mo?.disconnect(); window.removeEventListener("orientationchange", again); window.removeEventListener("resize", again); timers.forEach(clearTimeout); window.removeEventListener("pageshow", back); window.removeEventListener("focus", back); document.removeEventListener("visibilitychange", back); document.removeEventListener("gesturestart", noPinch); };
}

/** Placé dans <head> : crée la balise viewport à la bonne taille AVANT le premier affichage. React n'y touche jamais. */
export const UI_SCALE_BOOT_SCRIPT = `(function(){var v=100;try{var n=parseInt(localStorage.getItem("${UI_SCALE_KEY}"),10);if(n>=${UI_SCALE_MIN}&&n<=${UI_SCALE_MAX})v=n}catch(e){}var z=v/100,m=document.createElement("meta"),w="device-width";m.name="viewport";if(matchMedia("(pointer: coarse)").matches){if(v!==100){var a=Math.min(screen.width,screen.height),b=Math.max(screen.width,screen.height);w=Math.round((window.innerWidth>window.innerHeight?b:a)/z)}}else{document.documentElement.style.zoom=String(z);z=1}m.content="width="+w+", initial-scale="+z+", minimum-scale="+z+", maximum-scale="+z+", user-scalable=no, viewport-fit=cover";document.head.appendChild(m)})();`;
