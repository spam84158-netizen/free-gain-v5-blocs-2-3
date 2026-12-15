import { createServerFn } from "@tanstack/react-start";
import { runAssistant, type Msg } from "./assistant.server";

// Les règles et connaissances de l'assistant sont dans src/lib/assistant-rules.ts ; les fournisseurs d'IA dans assistant.server.ts.
export const askAssistant = createServerFn({ method: "POST" })
  .inputValidator((d: { messages: Msg[] }) => {
    if (!Array.isArray(d?.messages)) throw new Error("messages required");
    return { messages: d.messages.slice(-20).map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content).slice(0, 4000) })) as Msg[] };
  })
  .handler(async ({ data }) => {
    const r = await runAssistant(data.messages);
    if (r.text) return { text: r.text };
    // Aucun fournisseur n'a répondu : on le note dans les journaux du Worker (code + message), et le téléphone affiche la réponse locale.
    console.error("[assistant] aucune réponse IA :", r.configured === 0 ? "aucune clé IA configurée" : JSON.stringify(r.attempts));
    throw new Error("assistant unavailable");
  });
