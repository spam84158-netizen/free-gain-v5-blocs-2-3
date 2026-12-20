/** Domaine officiel de Free Gain : seule adresse utilisée dans les liens partagés (parrainage). */
export const SITE_URL = "https://richfreegain.com";
export const referralLink = (code: string) => `${SITE_URL}/?ref=${encodeURIComponent(code)}`;

const KEY = "fg-ref";
const VALID = /^FG[A-Z0-9]{4,10}$/;
/** Code de parrainage reçu par le lien, gardé jusqu'à ce que le serveur l'ait enregistré sur le compte. */
export const pendingRef = () => { try { const v = localStorage.getItem(KEY) ?? ""; return VALID.test(v) ? v : ""; } catch { return ""; } };
export const clearPendingRef = () => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } };

// Lu dès le chargement du fichier : le visiteur non connecté est redirigé vers /login et l'adresse perd son ?ref=.
if (typeof window !== "undefined") {
  try {
    const ref = (new URLSearchParams(window.location.search).get("ref") ?? "").trim().toUpperCase();
    if (VALID.test(ref)) localStorage.setItem(KEY, ref);
  } catch { /* ignore */ }
}
