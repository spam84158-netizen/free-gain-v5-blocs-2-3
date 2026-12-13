import { APP_VERSION } from "./version";

/**
 * Empêche l'ancienne version du site de rester affichée.
 * Le serveur publie /version.json (jamais mis en cache). Si la version du serveur est différente de celle
 * du code chargé, on vide les caches, on met à jour le service worker et on recharge une fois.
 * Si l'ancienne version revient quand même, on affiche le bandeau « Mettre à jour » (UpdateNotifier).
 */
if (typeof window !== "undefined") {
  const KEY = "fg-reload-for";
  let running = false;
  const wipe = async () => {
    try { const regs = (await navigator.serviceWorker?.getRegistrations?.()) ?? []; await Promise.all(regs.map((r) => r.update().catch(() => undefined))); } catch { /* ignore */ }
    try { if ("caches" in window) { const ks = await caches.keys(); await Promise.all(ks.map((k) => caches.delete(k))); } } catch { /* ignore */ }
  };
  const check = async () => {
    if (running) return;
    running = true;
    try {
      const r = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" });
      if (!r.ok) return;
      const { version } = (await r.json()) as { version?: string };
      if (!version || version === APP_VERSION) { sessionStorage.removeItem(KEY); return; }
      if (sessionStorage.getItem(KEY) === version) {
        window.dispatchEvent(new CustomEvent("fg:update-available", { detail: { version } }));
        return;
      }
      // Pas de rechargement automatique pendant une partie (la mise en jeu serait perdue) : on affiche seulement le bandeau.
      if (window.location.pathname.startsWith("/casino/")) { window.dispatchEvent(new CustomEvent("fg:update-available", { detail: { version } })); return; }
      sessionStorage.setItem(KEY, version);
      await wipe();
      window.location.reload();
    } catch { /* hors ligne : on réessaiera */ } finally { running = false; }
  };
  window.addEventListener("load", () => void check(), { once: true });
  setInterval(() => void check(), 60_000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void check(); });
}
export {};
