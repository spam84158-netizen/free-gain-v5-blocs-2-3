// Appels aux fournisseurs d'IA, côté serveur. Ordre : Groq, Gemini, compatible OpenAI (AI_API_KEY), Lovable, Anthropic.
// Un fournisseur qui échoue (clé refusée, quota, réseau) ne bloque jamais les suivants, et chaque échec est noté
// (code HTTP + message) pour le diagnostic de l'administrateur.
import { secret } from "./secrets.server";
import { ASSISTANT_SYSTEM } from "./assistant-rules";

export type Msg = { role: "user" | "assistant"; content: string };
export type Attempt = { provider: string; model?: string | undefined; ok: boolean; status?: number | undefined; detail?: string | undefined };
type Result = { text: string; attempts: Attempt[] };

const TIMEOUT_MS = 15_000;
const uniq = (a: (string | undefined)[]) => [...new Set(a.filter((x): x is string => !!x))];
const short = (s: string) => s.replace(/\s+/g, " ").slice(0, 240);
const errText = (e: unknown) => short(String((e as { message?: string })?.message ?? e));

// Modèle Groq par défaut (API compatible OpenAI). gpt-oss-120b est un modèle « raisonnement » : une partie du budget de
// tokens sert à réfléchir, donc on lui laisse de la marge (REASONING_HEADROOM) et on demande un raisonnement court.
export const GROQ_DEFAULT_MODEL = "openai/gpt-oss-120b";
const REASONING_HEADROOM = 1024;
const isGptOss = (model: string) => model.startsWith("openai/gpt-oss");

async function callOpenAiCompat(provider: string, base: string, key: string, models: string[], messages: Msg[], system: string, maxTokens: number): Promise<Result> {
  const attempts: Attempt[] = [];
  for (const model of models) {
    try {
      const r = await fetch(`${base}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        body: JSON.stringify({
          model,
          messages: [{ role: "system", content: system }, ...messages],
          temperature: 0.6,
          ...(isGptOss(model)
            ? { max_completion_tokens: maxTokens + REASONING_HEADROOM, reasoning_effort: "low" }
            : { max_tokens: maxTokens }),
        }),
      });
      if (r.ok) {
        const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
        const text = (j.choices?.[0]?.message?.content ?? "").trim();
        if (text) { attempts.push({ provider, model, ok: true, status: r.status }); return { text, attempts }; }
        attempts.push({ provider, model, ok: false, status: r.status, detail: "réponse vide" });
        continue;
      }
      attempts.push({ provider, model, ok: false, status: r.status, detail: short(await r.text()) });
      if (r.status === 401 || r.status === 403) break; // clé refusée : un autre modèle n'y changera rien
    } catch (e) { attempts.push({ provider, model, ok: false, detail: errText(e) }); break; }
  }
  return { text: "", attempts };
}

const GEMINI_HOSTS = { gemini: "https://generativelanguage.googleapis.com/v1beta/models", "gemini-vertex": "https://aiplatform.googleapis.com/v1/publishers/google/models" } as const;

async function callGemini(key: string, messages: Msg[], system: string, maxTokens: number): Promise<Result> {
  const attempts: Attempt[] = [];
  const models = uniq([secret("GEMINI_MODEL"), "gemini-flash-latest", "gemini-2.5-flash"]);
  // Les nouvelles clés « AQ. » ne sont pas toujours acceptées par l'adresse habituelle : on essaie aussi l'adresse Vertex.
  const hosts: (keyof typeof GEMINI_HOSTS)[] = key.startsWith("AQ.") ? ["gemini", "gemini-vertex"] : ["gemini"];
  for (const provider of hosts) {
    for (const model of models) {
      try {
        const r = await fetch(`${GEMINI_HOSTS[provider]}/${model}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          signal: AbortSignal.timeout(TIMEOUT_MS),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
            generationConfig: { maxOutputTokens: maxTokens, temperature: 0.7 },
          }),
        });
        if (r.ok) {
          const j = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
          const text = (j.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
          if (text) { attempts.push({ provider, model, ok: true, status: r.status }); return { text, attempts }; }
          attempts.push({ provider, model, ok: false, status: r.status, detail: "réponse vide" });
          continue;
        }
        attempts.push({ provider, model, ok: false, status: r.status, detail: short(await r.text()) });
        if ([401, 403, 429].includes(r.status)) break; // clé refusée ou quota : passer au serveur suivant
      } catch (e) { attempts.push({ provider, model, ok: false, detail: errText(e) }); break; }
    }
  }
  return { text: "", attempts };
}

async function callLovable(messages: Msg[], system: string, maxTokens: number): Promise<Result> {
  try {
    const { generateMessage } = await import("@lovable.dev/ai-gateway");
    const res = await generateMessage({ model: "anthropic/claude-sonnet-5-5", max_tokens: maxTokens, system, messages });
    const text = (res.content ?? []).map((b) => ("text" in b && typeof b.text === "string" ? b.text : "")).join("").trim();
    return { text, attempts: [{ provider: "lovable", ok: !!text, ...(text ? {} : { detail: "réponse vide" }) }] };
  } catch (e) { return { text: "", attempts: [{ provider: "lovable", ok: false, detail: errText(e) }] }; }
}

async function callAnthropic(key: string, messages: Msg[], system: string, maxTokens: number): Promise<Result> {
  const model = "claude-haiku-5-5";
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({ model, max_tokens: maxTokens, system, messages }),
    });
    if (!r.ok) return { text: "", attempts: [{ provider: "anthropic", model, ok: false, status: r.status, detail: short(await r.text()) }] };
    const j = (await r.json()) as { content: { type: string; text: string }[] };
    const text = j.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
    return { text, attempts: [{ provider: "anthropic", model, ok: !!text, status: r.status }] };
  } catch (e) { return { text: "", attempts: [{ provider: "anthropic", model, ok: false, detail: errText(e) }] }; }
}

type Provider = { id: string; keyName: string; configured: () => boolean; run: (m: Msg[], system: string, maxTokens: number) => Promise<Result> };
const geminiKey = () => secret("GEMINI_API_KEY") ?? secret("GOOGLE_API_KEY");
export const PROVIDERS: Provider[] = [
  { id: "groq", keyName: "GROQ_API_KEY", configured: () => !!secret("GROQ_API_KEY"),
    run: (m, s, t) => callOpenAiCompat("groq", "https://api.groq.com/openai/v1", secret("GROQ_API_KEY")!, uniq([secret("GROQ_MODEL"), GROQ_DEFAULT_MODEL, "llama-3.1-8b-instant"]), m, s, t) },
  { id: "gemini", keyName: "GEMINI_API_KEY", configured: () => !!geminiKey(), run: (m, s, t) => callGemini(geminiKey()!, m, s, t) },
  { id: "ai-api", keyName: "AI_API_KEY", configured: () => !!secret("AI_API_KEY"),
    run: (m, s, t) => {
      const key = secret("AI_API_KEY")!;
      const groq = key.startsWith("gsk_");
      const base = (secret("AI_BASE_URL") ?? (groq ? "https://api.groq.com/openai/v1" : "https://api.openai.com/v1")).replace(/\/$/, "");
      return callOpenAiCompat("ai-api", base, key, [secret("AI_MODEL") ?? (groq ? GROQ_DEFAULT_MODEL : "gpt-4o-mini")], m, s, t);
    } },
  { id: "lovable", keyName: "LOVABLE_API_KEY", configured: () => !!secret("LOVABLE_API_KEY"), run: (m, s, t) => callLovable(m, s, t) },
  { id: "anthropic", keyName: "ANTHROPIC_API_KEY", configured: () => !!secret("ANTHROPIC_API_KEY"), run: (m, s, t) => callAnthropic(secret("ANTHROPIC_API_KEY")!, m, s, t) },
];

/** Réponse de l'assistant : le premier fournisseur qui répond gagne. `text` vide = aucun n'a répondu (voir `attempts`). */
export async function runAssistant(messages: Msg[]): Promise<{ text: string; attempts: Attempt[]; configured: number }> {
  const attempts: Attempt[] = [];
  const list = PROVIDERS.filter((p) => p.configured());
  for (const p of list) {
    const r = await p.run(messages, ASSISTANT_SYSTEM, 900);
    attempts.push(...r.attempts);
    if (r.text) return { text: r.text, attempts, configured: list.length };
  }
  return { text: "", attempts, configured: list.length };
}

/** Teste chaque fournisseur configuré avec une toute petite question (pour la page Diagnostic de l'administrateur). */
export async function testProviders(): Promise<{ id: string; keyName: string; configured: boolean; attempts: Attempt[] }[]> {
  const probe: Msg[] = [{ role: "user", content: "Réponds seulement : OK" }];
  return Promise.all(PROVIDERS.map(async (p) => {
    if (!p.configured()) return { id: p.id, keyName: p.keyName, configured: false, attempts: [] };
    const r = await p.run(probe, "Tu es un test de connexion. Réponds par un seul mot.", 200);
    return { id: p.id, keyName: p.keyName, configured: true, attempts: r.attempts };
  }));
}
