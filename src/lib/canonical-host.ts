/** Domaine officiel unique de Free Gain. */
export const CANONICAL_ORIGIN = "https://richfreegain.com";

/**
 * Ancienne adresse gratuite Cloudflare (*.workers.dev) : renvoie l'adresse équivalente sur le domaine
 * officiel, avec le même chemin et les mêmes paramètres. Renvoie null pour tout autre domaine
 * (richfreegain.com et www.richfreegain.com sont servis normalement).
 */
export function legacyRedirectTarget(requestUrl: string): string | null {
  let url: URL;
  try { url = new URL(requestUrl); } catch { return null; }
  if (!url.hostname.toLowerCase().endsWith(".workers.dev")) return null;
  return CANONICAL_ORIGIN + url.pathname + url.search;
}
