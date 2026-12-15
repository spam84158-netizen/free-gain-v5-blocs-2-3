import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { requireUser } from "./user-auth-middleware";
import { secret } from "./secrets.server";
import { testProviders, type Attempt } from "./assistant.server";
import { telegramDiagnose, type DiagLine } from "./telegram.server";

export type { DiagLine };

/** Phrase qui dit quoi faire selon la réponse du fournisseur d'IA. */
function explainAi(id: string, keyName: string, a: Attempt[]): DiagLine {
  const label = `Assistant IA : ${id} (${keyName})`;
  const good = a.find((x) => x.ok);
  if (good) return { level: "ok", label, detail: `Répond correctement${good.model ? ` (modèle ${good.model})` : ""}.` };
  const reached = a.some((x) => x.status === 200);
  if (reached) return { level: "warn", label, detail: "Le service répond mais renvoie un texte vide : essayez un autre modèle (variable GROQ_MODEL ou GEMINI_MODEL)." };
  const last = a[a.length - 1];
  const st = last?.status;
  const raw = a.map((x) => `${x.provider}${x.model ? `/${x.model}` : ""} → ${x.status ?? "pas de réponse"}${x.detail ? ` (${x.detail.slice(0, 110)})` : ""}`).join(" ; ");
  let why = "Échec inconnu.";
  if (st === 401 || st === 403 || a.some((x) => x.status === 401 || x.status === 403)) why = "Clé refusée : ce n'est pas la bonne clé pour ce service, elle a été supprimée, ou elle est limitée à d'autres usages. Recopiez-la entière, sans espace.";
  else if (st === 404 || st === 400) why = "Modèle refusé ou introuvable : mettez dans GROQ_MODEL ou GEMINI_MODEL un modèle qui existe encore chez ce fournisseur.";
  else if (st === 429) why = "Limite gratuite atteinte : attendez quelques minutes, ou utilisez une autre clé.";
  else if (st === undefined) why = "Aucune réponse du service depuis le serveur (réseau ou délai dépassé).";
  else if (st >= 500) why = "Le fournisseur a un problème de son côté : réessayez plus tard.";
  if (id === "gemini" && /^AQ\./.test(secret("GEMINI_API_KEY") ?? "")) why += " Votre clé commence par « AQ. » (nouveau format Google) : des utilisateurs signalent qu'elle est parfois refusée par l'API Gemini. Essayez de créer une clé commençant par « AIza » dans Google AI Studio, ou gardez Groq.";
  return { level: "bad", label, detail: `${why}\nDétail : ${raw}` };
}

async function assertAdmin(supabase: SupabaseClient<Database>, userId: string) {
  const { data } = await supabase.rpc("is_admin", { _user_id: userId });
  if (!data) throw new Error("Réservé à l'administrateur.");
}

export const diagnoseAi = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }): Promise<DiagLine[]> => {
    await assertAdmin(context.supabase, context.userId);
    const rows = await testProviders();
    const used = rows.filter((r) => r.configured);
    if (!used.length) return [{ level: "bad", label: "Assistant IA", detail: "Aucune clé IA dans les secrets du Worker (GROQ_API_KEY, GEMINI_API_KEY…). L'assistant répond alors avec ses réponses locales." }];
    const lines = used.map((r) => explainAi(r.id, r.keyName, r.attempts));
    if (!lines.some((l) => l.level === "ok")) lines.push({ level: "bad", label: "Résultat", detail: "Aucun fournisseur ne répond : les joueurs reçoivent seulement les réponses locales de secours." });
    return lines;
  });

export const diagnoseTelegram = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator((d: { sendTest?: boolean }) => ({ sendTest: d?.sendTest === true }))
  .handler(async ({ data, context }): Promise<DiagLine[]> => {
    await assertAdmin(context.supabase, context.userId);
    return telegramDiagnose(data.sendTest);
  });
