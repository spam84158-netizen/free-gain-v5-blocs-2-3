import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { keyedFetch, supabaseServerEnv } from "@/lib/supabase-env.server";
import { CANONICAL_ORIGIN } from "@/lib/canonical-host";
import { secret } from "@/lib/secrets.server";
import { sendTelegram } from "@/lib/telegram.server";

const sent = new Set<string>();
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });

// Alerte Telegram dans le groupe du support quand un joueur clique sur « Parler à un agent ».
// Secrets du Worker : TELEGRAM_BOT_TOKEN, TELEGRAM_SUPPORT_CHAT_ID.
export const Route = createFileRoute("/api/support/notify")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let ticketId = "";
        try { ticketId = String(((await request.json()) as { ticketId?: string }).ticketId ?? ""); } catch { return json({ ok: false }, 400); }
        const env = supabaseServerEnv();
        const token = (request.headers.get("authorization") ?? "").replace(/^Bearer /, "");
        if (!env || !token || !ticketId) return json({ ok: false, reason: "requete-incomplete" }, 400);
        if (!secret("TELEGRAM_BOT_TOKEN")) { console.error("[support] Telegram : TELEGRAM_BOT_TOKEN absent des secrets du Worker."); return json({ ok: false, reason: "telegram-non-configure" }); }
        // Lecture avec le jeton du joueur : seule SA conversation est visible (règles d'accès de la base).
        const asUser = createClient(env.url, env.key, { global: { fetch: keyedFetch(env.key), headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
        const { data: t } = await asUser.from("support_tickets").select("id, player_name, subject, status, escalated_at").eq("id", ticketId).maybeSingle();
        if (!t) { console.error("[support] Telegram : conversation introuvable avec le jeton du joueur."); return json({ ok: false, reason: "conversation-introuvable" }); }
        if (sent.has(t.id)) return json({ ok: true, reason: "deja-envoye" });
        if (t.status !== "waiting") return json({ ok: false, reason: "pas-en-attente" });
        if (!t.escalated_at || Date.now() - new Date(t.escalated_at).getTime() > 120_000) return json({ ok: false, reason: "demande-trop-ancienne" });
        sent.add(t.id);
        const link = `${CANONICAL_ORIGIN}/agent?t=${t.id}`;
        const text = `🔔 Nouvelle demande d'assistance\nJoueur : ${String(t.player_name ?? "Joueur").slice(0, 60)}\nSujet : ${String(t.subject ?? "Parler à un agent").slice(0, 200)}\n\nRépondre : ${link}`;
        const r = await sendTelegram(text, { text: "Répondre au joueur", url: link });
        if (!r.ok) { sent.delete(t.id); console.error("[support] Telegram :", r.reason); }
        return json({ ok: r.ok, ...(r.ok ? {} : { reason: r.reason }) });
      },
    },
  },
});
