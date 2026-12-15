import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { aiReply, alertTeam, type ChatMsg } from "./support.server";
import { localAnswer } from "./assistant-local";

const uuid = z.string().uuid();
const chatInput = z.object({
  ticketId: uuid.nullable(),
  message: z.string().trim().min(1).max(2000),
  /** Utilisé seulement tant que les tables d'assistance n'existent pas (conversation non enregistrée). */
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) })).max(20).default([]),
});

export type SupportChatResult = {
  ticketId: string | null;
  /** false = conversation non enregistrée (script SQL 004 pas encore exécuté). */
  saved: boolean;
  /** null quand un agent humain a la main : l'IA ne répond plus. */
  reply: string | null;
  source: "groq" | "ia" | "local" | "agent";
};

/** Message du joueur → enregistré sur son ticket → réponse de l'IA (Groq) tant qu'aucun humain n'a été demandé. */
export const supportChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => chatInput.parse(d))
  .handler(async ({ data, context }): Promise<SupportChatResult> => {
    const sb = context.supabase as unknown as SupabaseClient;
    let ticketId = data.ticketId;
    let saved = true;
    if (!ticketId) {
      const { data: id, error } = await sb.rpc("support_open_ticket", { _subject: data.message.slice(0, 120) });
      if (error || !id) saved = false; else ticketId = id as string;
    }
    let status = "ai";
    let history: ChatMsg[] = [...data.history, { role: "user", content: data.message }];
    if (saved && ticketId) {
      const { error } = await sb.rpc("support_post", { _ticket: ticketId, _sender: "user", _body: data.message });
      if (error) saved = false;
      else {
        const [{ data: t }, { data: rows }] = await Promise.all([
          sb.from("support_tickets").select("status").eq("id", ticketId).maybeSingle(),
          sb.from("support_messages").select("sender, body").eq("ticket_id", ticketId).in("sender", ["user", "ai"]).order("id", { ascending: false }).limit(16),
        ]);
        status = (t as { status?: string } | null)?.status ?? "ai";
        const list = ((rows ?? []) as { sender: string; body: string }[]).reverse();
        if (list.length) history = list.map((m) => ({ role: m.sender === "ai" ? "assistant" : "user", content: m.body }));
      }
    }
    if (status !== "ai") return { ticketId, saved, reply: null, source: "agent" };

    const ai = await aiReply(history);
    const previous = [...history].reverse().find((m) => m.role === "assistant")?.content;
    const reply = ai?.text ?? localAnswer(data.message, previous);
    if (saved && ticketId) await sb.rpc("support_post", { _ticket: ticketId, _sender: "ai", _body: reply });
    return { ticketId, saved, reply, source: ai?.source ?? "local" };
  });

export type HumanResult = { ok: true; alerted: boolean } | { ok: false; reason: "storage" };

/** « Parler à un agent » : le ticket passe en attente et l'équipe est alertée dans son groupe Telegram. */
export const supportRequestHuman = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ ticketId: uuid.nullable() }).parse(d))
  .handler(async ({ data, context }): Promise<HumanResult> => {
    const sb = context.supabase as unknown as SupabaseClient;
    let ticketId = data.ticketId;
    if (!ticketId) {
      const { data: id, error } = await sb.rpc("support_open_ticket", { _subject: "Demande d'un agent" });
      if (error || !id) return { ok: false, reason: "storage" };
      ticketId = id as string;
    }
    const { data: info, error } = await sb.rpc("support_request_human", { _ticket: ticketId });
    if (error || !info) return { ok: false, reason: "storage" };
    const i = info as { already?: boolean; name?: string; phone?: string; question?: string };
    if (i.already) return { ok: true, alerted: true };
    const alerted = await alertTeam({ ticketId, name: i.name ?? "Joueur", phone: i.phone ?? "", question: i.question ?? "" });
    return { ok: true, alerted };
  });
