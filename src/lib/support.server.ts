import { SUPPORT_SYSTEM } from "./support-knowledge";
import { SITE_URL } from "./site";

export type ChatMsg = { role: "user" | "assistant"; content: string };

/** Groq (API compatible OpenAI). Clé GROQ_API_KEY côté serveur uniquement ; une clé gsk_ dans AI_API_KEY est acceptée. */
async function groq(messages: ChatMsg[]): Promise<string | null> {
  const generic = process.env["AI_API_KEY"];
  const key = process.env["GROQ_API_KEY"] ?? (generic?.startsWith("gsk_") ? generic : undefined);
  if (!key) return null;
  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: process.env["GROQ_MODEL"] ?? "llama-3.3-70b-versatile",
      temperature: 0.4, max_tokens: 700,
      messages: [{ role: "system", content: SUPPORT_SYSTEM }, ...messages],
    }),
  });
  if (!r.ok) { console.error("[assistance] Groq :", r.status, (await r.text()).slice(0, 300)); return null; }
  const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
  return (j.choices?.[0]?.message?.content ?? "").trim() || null;
}

/** Autres fournisseurs déjà pris en charge par le projet, utilisés seulement si Groq n'est pas configuré ou échoue. */
async function fallbackProviders(messages: ChatMsg[]): Promise<string | null> {
  const gKey = process.env["GEMINI_API_KEY"] ?? process.env["GOOGLE_API_KEY"];
  if (gKey) {
    const gModel = process.env["GEMINI_MODEL"] ?? "gemini-flash-latest";
    const gr = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${gModel}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": gKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SUPPORT_SYSTEM }] },
        contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
        generationConfig: { maxOutputTokens: 900, temperature: 0.5 },
      }),
    });
    if (gr.ok) {
      const gj = (await gr.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const text = (gj.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
      if (text) return text;
    } else console.error("[assistance] Gemini :", gr.status, (await gr.text()).slice(0, 300));
  }
  const key = process.env["AI_API_KEY"];
  if (key && !key.startsWith("gsk_")) {
    const base = (process.env["AI_BASE_URL"] ?? "https://api.openai.com/v1").replace(/\/$/, "");
    const r = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: process.env["AI_MODEL"] ?? "gpt-4o-mini", max_tokens: 900, messages: [{ role: "system", content: SUPPORT_SYSTEM }, ...messages] }),
    });
    if (r.ok) {
      const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
      const text = (j.choices?.[0]?.message?.content ?? "").trim();
      if (text) return text;
    } else console.error("[assistance] fournisseur IA :", r.status, (await r.text()).slice(0, 300));
  }
  if (process.env["LOVABLE_API_KEY"]) {
    try {
      const { generateMessage } = await import("@lovable.dev/ai-gateway");
      const res = await generateMessage({ model: "anthropic/claude-sonnet-5-5", max_tokens: 900, system: SUPPORT_SYSTEM, messages });
      const text = (res.content ?? []).map((b) => ("text" in b && typeof b.text === "string" ? b.text : "")).join("").trim();
      if (text) return text;
    } catch { /* déploiement externe : fournisseur suivant */ }
  }
  const aKey = process.env["ANTHROPIC_API_KEY"];
  if (aKey) {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": aKey, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: "claude-haiku-5-5", max_tokens: 900, system: SUPPORT_SYSTEM, messages }),
    });
    if (r.ok) {
      const j = (await r.json()) as { content: { type: string; text: string }[] };
      const text = j.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
      if (text) return text;
    }
  }
  return null;
}

/** Réponse de l'IA, ou null si aucun fournisseur ne répond (l'appelant bascule alors sur les réponses locales). */
export async function aiReply(messages: ChatMsg[]): Promise<{ text: string; source: "groq" | "ia" } | null> {
  try { const g = await groq(messages); if (g) return { text: g, source: "groq" }; } catch (e) { console.error("[assistance] Groq", e); }
  try { const f = await fallbackProviders(messages); if (f) return { text: f, source: "ia" }; } catch (e) { console.error("[assistance] IA", e); }
  return null;
}

export const agentLink = (ticketId: string) => `${SITE_URL}/agent?ticket=${encodeURIComponent(ticketId)}`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Alerte dans le groupe Telegram de l'équipe. Renvoie false si le bot n'est pas configuré ou si Telegram refuse. */
export async function alertTeam(t: { ticketId: string; name: string; phone: string; question: string }): Promise<boolean> {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  const chat = process.env["TELEGRAM_GROUP_CHAT_ID"];
  if (!token || !chat) { console.error("[assistance] TELEGRAM_BOT_TOKEN ou TELEGRAM_GROUP_CHAT_ID manquant : alerte non envoyée"); return false; }
  const text = [
    "🔔 <b>Nouvelle demande d'assistance</b>",
    `👤 Joueur : ${esc(t.name || "Joueur")}`,
    `📞 Téléphone : ${esc(t.phone || "non renseigné")}`,
    `💬 Question : ${esc(t.question.slice(0, 400) || "(aucun message)")}`,
    "",
    `➡️ Prendre en charge : ${agentLink(t.ticketId)}`,
  ].join("\n");
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chat, text, parse_mode: "HTML", link_preview_options: { is_disabled: true } }),
    });
    if (!r.ok) { console.error("[assistance] Telegram :", r.status, (await r.text()).slice(0, 300)); return false; }
    return true;
  } catch (e) { console.error("[assistance] Telegram", e); return false; }
}
