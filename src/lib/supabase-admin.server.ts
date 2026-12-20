// Client de base avec la clé de service (contourne les règles d'accès) : réservé aux gestionnaires serveur de confiance.
// Le secret SUPABASE_SERVICE_ROLE_KEY vit uniquement dans les secrets du Worker, jamais dans le dépôt.
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { keyedFetch, supabaseServerEnv } from "./supabase-env.server";

export function supabaseAdminClient() {
  const env = supabaseServerEnv();
  const service = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!env || !service) throw new Error("Configuration du serveur incomplète (clé de service absente).");
  return createClient<Database>(env.url, service, { global: { fetch: keyedFetch(service) }, auth: { persistSession: false, autoRefreshToken: false } });
}
