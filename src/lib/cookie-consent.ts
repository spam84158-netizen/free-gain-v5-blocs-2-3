// Choix « cookies » du visiteur, demandé une seule fois à la première entrée sur le site.
// Les cookies/stockages ESSENTIELS (connexion, copie de secours de la session, thème) fonctionnent dans les deux cas :
// sans eux, le site ne peut pas garder le joueur connecté.
export const COOKIE_KEY = "fg_cookie_consent";
export type CookieChoice = "all" | "essential";

export function readCookieChoice(): CookieChoice | null {
  try {
    const raw = localStorage.getItem(COOKIE_KEY);
    if (!raw) return null;
    const v = (JSON.parse(raw) as { choice?: string }).choice;
    return v === "all" || v === "essential" ? v : null;
  } catch { return null; }
}

export function saveCookieChoice(choice: CookieChoice): void {
  try { localStorage.setItem(COOKIE_KEY, JSON.stringify({ choice, at: new Date().toISOString() })); } catch { /* stockage bloqué : la demande réapparaîtra */ }
  try { document.cookie = `${COOKIE_KEY}=${choice}; Max-Age=${60 * 60 * 24 * 365}; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`; } catch { /* ignore */ }
}
