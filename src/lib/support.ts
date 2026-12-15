// Assistance client : types et petits outils partagés par /assistant et /agent.
import { supabase } from "@/lib/supabase/client";

export type TicketStatus = "ai" | "waiting" | "active" | "closed";
export type Ticket = {
  id: string; user_id: string; player_name: string | null; subject: string | null; status: TicketStatus;
  agent_id: string | null; agent_name: string | null; escalated_at: string | null; closed_at: string | null;
  created_at: string; last_message_at: string;
};
export type SupportMsg = { id: number; ticket_id: string; sender: "user" | "ai" | "agent" | "system"; body: string; created_at: string };
export const TICKET_COLS = "id, user_id, player_name, subject, status, agent_id, agent_name, escalated_at, closed_at, created_at, last_message_at";
export const POLL_MS = 3000;
/** Au bout de ce délai sans agent, le joueur reçoit un message d'attente rassurant. */
export const WAIT_NOTICE_MS = 20_000;

export const statusLabel = (t: Pick<Ticket, "status" | "agent_name">) =>
  t.status === "ai" ? "Assistant IA" : t.status === "waiting" ? "En attente d'un agent" : t.status === "active" ? `Avec ${t.agent_name ?? "un agent"}` : "Terminée";

/** Prévient le groupe Telegram de l'équipe (le jeton du joueur prouve que la conversation est bien la sienne). */
export async function notifyTeam(ticketId: string): Promise<void> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    await fetch("/api/support/notify", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ ticketId }) });
  } catch { /* l'alerte est un plus : la demande reste visible dans l'espace agent */ }
}
