/** Lien reçu dans le groupe Telegram (/agent?ticket=ID) : gardé pendant la connexion, puis rouvert. */
const KEY = "fg-agent-ticket";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isTicketId = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
/** Renvoie le ticket en attente (ou "" pour l'espace agent sans ticket) puis l'oublie ; null s'il n'y a rien. */
export const takePendingAgent = (): string | null => {
  try { const v = sessionStorage.getItem(KEY); if (v === null) return null; sessionStorage.removeItem(KEY); return isTicketId(v) ? v : ""; } catch { return null; }
};
if (typeof window !== "undefined") {
  try {
    if (window.location.pathname === "/agent") sessionStorage.setItem(KEY, new URLSearchParams(window.location.search).get("ticket") ?? "");
  } catch { /* ignore */ }
}
