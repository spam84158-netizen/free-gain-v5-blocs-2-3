import { APP_VERSION } from "./version";
import { APP_BUILD } from "./update";

/**
 * Empêche l'ancienne version du site de rester affichée.
 * Le serveur publie /version.json (jamais mis en cache). Si la version du serveur est différente de celle
 * du code chargé, on vide les caches, on met à jour le service worker et on recharge une fois.
 * Dès que la version diffère, on affiche la page de mise à jour obligatoire (UpdateNotifier), jamais de rechargement silencieux.
 */
if (typeof window !== "undefined") {
  // Chaque appel vers notre serveur indique le numéro de build ; un 426 déclenche l'écran de mise à jour obligatoire.
  const nativeFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const own = url.startsWith("/") || url.startsWith(window.location.origin);
    if (!own) return nativeFetch(input, init);
    const headers = new Headers(init?.headers ?? (typeof input !== "string" && !(input instanceof URL) ? input.headers : undefined));
    headers.set("x-app-build", String(APP_BUILD));
    const res = await nativeFetch(input, { ...init, headers });
    if (res.status === 426) window.dispatchEvent(new CustomEvent("fg:update-required", { detail: { blocked: true } }));
    return res;
  };
  const KEY = "fg-reload-for";
  // Mises à jour déjà faites par le joueur (gardées sur l'appareil) : elles ne sont plus jamais redemandées.
  // Une nouvelle mise à jour (autre version, ou nouveau minimum) a une autre valeur et s'affiche normalement.
  const DONE = "fg-update-done";
  const isDone = (t: string) => { try { return (JSON.parse(localStorage.getItem(DONE) ?? "[]") as string[]).includes(t); } catch { return false; } };
  const addDone = (t: string) => { try { const prev = JSON.parse(localStorage.getItem(DONE) ?? "[]") as string[]; localStorage.setItem(DONE, JSON.stringify([...new Set([...prev, t])].slice(-20))); } catch { /* stockage indisponible */ } };
  // Appareil déjà utilisé avant cette ouverture ? Lu AVANT que l'écran « Bon retour » ne marque l'activité.
  // Les pages viennent toujours du réseau : un joueur qui rouvre l'application après une livraison charge DIRECTEMENT la nouvelle
  // version, donc la version du serveur est égale à celle du code et l'ancien contrôle ne proposait jamais la mise à jour.
  // Désormais, chaque appareil déjà utilisé voit la page de mise à jour une fois par version ; un nouvel appareil est considéré à jour.
  let returning = false;
  try { returning = localStorage.getItem("fg-last-active-time") !== null; } catch { /* rien */ }
  if (!returning) addDone(`v:${APP_VERSION}`);
  let running = false;
  // Avant tout rechargement : on laisse finir un éventuel renouvellement de la connexion (sinon le jeton
  // renouvelé pouvait être perdu au rechargement et le joueur se retrouvait déconnecté). 3 s maximum.
  const settleAuth = async () => {
    try {
      const { supabase, supabaseConfigured } = await import("./supabase/client");
      if (!supabaseConfigured) return;
      const { saveSessionBackup } = await import("./session-backup");
      const { data } = await Promise.race([supabase.auth.getSession(), new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), 3000))]);
      await Promise.race([saveSessionBackup(data.session?.refresh_token), new Promise<void>((r) => setTimeout(r, 2000))]);
    } catch { /* on recharge quand même */ }
  };
  const wipe = async () => {
    try { const regs = (await navigator.serviceWorker?.getRegistrations?.()) ?? []; await Promise.all(regs.map((r) => r.update().catch(() => undefined))); } catch { /* ignore */ }
    try { if ("caches" in window) { const ks = await caches.keys(); await Promise.all(ks.map((k) => caches.delete(k))); } } catch { /* ignore */ }
  };
  const check = async () => {
    if (running) return;
    running = true;
    try {
      let version: string = APP_VERSION;
      try {
        const r = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" });
        if (r.ok) { try { const j = (await r.json()) as { version?: string }; if (j?.version) version = j.version; } catch { /* réponse illisible : on se base sur le code chargé */ } }
      } catch { return; /* hors ligne : on réessaiera */ }
      if (version === APP_VERSION) sessionStorage.removeItem(KEY);
      if (isDone(`v:${version}`)) return;
      // Même version que le serveur : la page n'est proposée qu'aux appareils déjà utilisés qui ne l'ont jamais faite.
      if (version === APP_VERSION && !returning) return;
      // Nouvelle version sur le serveur : on affiche TOUJOURS la page de mise à jour (obligatoire, avec décompte),
      // plus de rechargement silencieux. C'est elle qui sauvegarde la connexion, vide les anciens fichiers et recharge.
      (window as unknown as { __fgUpdate?: { target: string } }).__fgUpdate = { target: `v:${version}` };
      window.dispatchEvent(new CustomEvent("fg:update-available", { detail: { version, target: `v:${version}` } }));
    } catch { /* hors ligne : on réessaiera */ } finally { running = false; }
  };
  // À l'ouverture : si le build est sous le minimum du serveur, on propose la mise à jour (le joueur peut passer).
  const checkMin = async () => {
    try {
      const r = await nativeFetch("/api/min-build", { cache: "no-store" });
      if (!r.ok) return;
      const { min } = (await r.json()) as { min?: number };
      if (Number(min) > APP_BUILD && !isDone(`m:${min}`)) (window as unknown as { __fgUpdate?: { target: string } }).__fgUpdate = { target: `m:${min}` };
      if (Number(min) > APP_BUILD && !isDone(`m:${min}`)) window.dispatchEvent(new CustomEvent("fg:update-required", { detail: { blocked: false, target: `m:${min}` } }));
    } catch { /* hors ligne */ }
  };
  const first = () => { void check(); void checkMin(); };
  if (document.readyState === "complete") window.setTimeout(first, 1500); else window.addEventListener("load", first, { once: true });
  setInterval(() => void check(), 20_000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void check(); });
}
export {};
