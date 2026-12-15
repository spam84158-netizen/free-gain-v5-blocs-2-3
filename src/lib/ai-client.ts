/**
 * Client IA configurable — indépendant de Lovable.
 * Utilise l'API Anthropic directement via une Server Function TanStack Start.
 * Les clés API restent côté serveur et ne sont jamais exposées au navigateur.
 */

export type AIMessage = { role: "user" | "assistant"; content: string };

export type AIConfig = {
  model?: string;
  maxTokens?: number;
  systemPrompt?: string;
};

const DEFAULT_CONFIG: Required<AIConfig> = {
  model: "claude-sonnet-4-6",
  maxTokens: 1000,
  systemPrompt: `Tu es l'assistant Free Gain, une plateforme de paris sportifs et casino en FCFA pour l'Afrique de l'Ouest.
Tu réponds en français, de manière concise et utile. 
Tu peux aider sur : paris sportifs, règles des jeux, dépôts/retraits, navigation dans l'app.
Tu ne peux pas modifier les soldes ni créer des transactions.`,
};

/**
 * Envoi d'un message à l'assistant IA.
 * À connecter à une Server Function pour sécuriser la clé API.
 */
export async function sendAIMessage(
  messages: AIMessage[],
  config: AIConfig = {}
): Promise<string> {
  const cfg = { ...DEFAULT_CONFIG, ...config };

  // Appel via l'endpoint serveur (à implémenter dans /routes/api/ai.ts)
  const res = await fetch("/api/ai/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages, ...cfg }),
  });

  if (!res.ok) {
    throw new Error(`AI request failed: ${res.status}`);
  }

  const data = await res.json() as { content: string };
  return data.content;
}

/**
 * Fournisseurs IA supportés — permet de changer sans reconstruire.
 */
export const AI_PROVIDERS = {
  anthropic: {
    name: "Anthropic Claude",
    envKey: "ANTHROPIC_API_KEY",
    models: ["claude-sonnet-4-6", "claude-haiku-5-5"],
    endpoint: "https://api.anthropic.com/v1/messages",
  },
  openai: {
    name: "OpenAI",
    envKey: "OPENAI_API_KEY",
    models: ["gpt-4o-mini", "gpt-4o"],
    endpoint: "https://api.openai.com/v1/chat/completions",
  },
} as const;

export type AIProvider = keyof typeof AI_PROVIDERS;
