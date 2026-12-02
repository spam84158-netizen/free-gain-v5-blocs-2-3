import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/ai/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apiKey = process.env["ANTHROPIC_API_KEY"];
        if (!apiKey) {
          return new Response(JSON.stringify({ error: "AI not configured" }), {
            status: 503, headers: { "Content-Type": "application/json" },
          });
        }

        let body: { messages?: unknown[]; model?: string; maxTokens?: number; systemPrompt?: string };
        try { body = await request.json() as typeof body; }
        catch { return new Response(JSON.stringify({ error: "Invalid JSON" }), { status: 400, headers: { "Content-Type": "application/json" } }); }

        const { messages = [], model = "claude-sonnet-4-6", maxTokens = 1000, systemPrompt } = body;

        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model,
            max_tokens: maxTokens,
            system: systemPrompt ?? "Tu es l'assistant Free Gain. Réponds en français, de manière concise.",
            messages,
          }),
        });

        if (!res.ok) {
          const err = await res.text();
          return new Response(JSON.stringify({ error: err }), {
            status: res.status, headers: { "Content-Type": "application/json" },
          });
        }

        const data = await res.json() as { content: { type: string; text: string }[] };
        const content = data.content.filter((b) => b.type === "text").map((b) => b.text).join("");
        return new Response(JSON.stringify({ content }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
