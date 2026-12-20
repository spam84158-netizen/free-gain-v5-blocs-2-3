// Diagnostic complet vu DEPUIS le Worker (clés présentes, IA qui répond, Telegram qui envoie), en texte brut.
// Réservé à qui connaît DIAG_KEY (secret du Worker, créé par termux-ia-telegram.sh). Sans DIAG_KEY : la page n'existe pas.
import { secret } from "./secrets.server";
import { runAssistant, testProviders } from "./assistant.server";
import { telegramDiagnose } from "./telegram.server";
import { supabaseServerEnv } from "./supabase-env.server";
import { getMinBuild } from "./min-build.server";

const NAMES = [
  "GROQ_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY", "AI_API_KEY", "ANTHROPIC_API_KEY", "LOVABLE_API_KEY",
  "TELEGRAM_BOT_TOKEN", "TELEGRAM_SUPPORT_CHAT_ID", "TELEGRAM_SUPPORT_THREAD_ID", "VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY",
];
const text = (s: string, status = 200) => new Response(s, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
const same = (a: string, b: string) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

export async function handleDiag(request: Request): Promise<Response> {
  const key = secret("DIAG_KEY");
  if (!key) return text("Not found", 404);
  if (!same(request.headers.get("x-diag-key") ?? "", key)) return text("Interdit", 403);
  const send = new URL(request.url).searchParams.get("send") === "1";
  const out: string[] = [];

  out.push("== SECRETS VUS PAR LE WORKER (présent / longueur) ==");
  for (const n of NAMES) { const v = secret(n); out.push(`${v ? "✅" : "⚪"} ${n} : ${v ? `présent (${v.length} caractères)` : "absent"}`); }

  out.push("", "== BASE DE DONNÉES (Supabase) ==");
  const env = supabaseServerEnv();
  out.push(env ? `✅ Adresse et clé publique trouvées (${env.url})` : "❌ Adresse/clé Supabase introuvables côté serveur : l'alerte Telegram du support répond « requete-incomplete ». Ajoutez SUPABASE_URL et SUPABASE_PUBLISHABLE_KEY aux secrets ou compilez avec le fichier .env.");
  try { out.push(`ℹ️ Build minimum exigé par la base : ${await getMinBuild()}`); } catch { /* ignore */ }

  out.push("", "== ASSISTANT IA : test de chaque fournisseur ==");
  const rows = await testProviders();
  if (!rows.some((r) => r.configured)) out.push("❌ Aucune clé IA (GROQ_API_KEY, GEMINI_API_KEY…) dans les secrets : l'assistant ne répond qu'avec ses réponses locales.");
  for (const r of rows.filter((x) => x.configured)) {
    const ok = r.attempts.find((a) => a.ok);
    if (ok) { out.push(`✅ ${r.id} (${r.keyName}) répond${ok.model ? ` — modèle ${ok.model}` : ""}`); continue; }
    out.push(`❌ ${r.id} (${r.keyName}) ne répond pas :`);
    for (const a of r.attempts) out.push(`   · ${a.model ?? a.provider} → ${a.status ?? "aucune réponse"}${a.detail ? ` : ${a.detail.slice(0, 160)}` : ""}`);
  }

  out.push("", "== ASSISTANT IA : vraie question comme un joueur ==");
  const chat = await runAssistant([{ role: "user", content: "Bonjour, comment faire un dépôt ?" }]);
  out.push(chat.text ? `✅ Réponse reçue : ${chat.text.replace(/\s+/g, " ").slice(0, 200)}…` : `❌ Aucune réponse IA (${chat.configured} fournisseur(s) configuré(s)). Les joueurs reçoivent la réponse locale de secours.`);

  out.push("", `== TELEGRAM${send ? " (avec message d'essai)" : ""} ==`);
  for (const l of await telegramDiagnose(send)) out.push(`${l.level === "ok" ? "✅" : l.level === "warn" ? "⚠️" : "❌"} ${l.label} : ${l.detail}`);

  out.push("", "Fin du diagnostic.");
  return text(out.join("\n"));
}
