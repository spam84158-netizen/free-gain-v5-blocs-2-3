import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { keyedFetch, supabaseServerEnv } from "./supabase-env.server";

/**
 * Vérifie le joueur connecté pour une fonction serveur et fournit un client de base agissant en son nom.
 * Même contrôle que le middleware d'origine, mais la configuration vient de supabaseServerEnv() : elle
 * fonctionne aussi sur le Worker de production, où SUPABASE_URL n'est pas forcément défini.
 */
export const requireUser = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const env = supabaseServerEnv();
  if (!env) {
    console.error("[Free Gain] Configuration de la base absente côté serveur (SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY).");
    throw new Error("Service momentanément indisponible : configuration du serveur incomplète.");
  }
  const authHeader = getRequest()?.headers?.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token || token.split(".").length !== 3) throw new Error("Unauthorized: connexion requise");

  const supabase = createClient<Database>(env.url, env.key, {
    global: {
      fetch: keyedFetch(env.key),
      headers: { Authorization: `Bearer ${token}` },
    },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.getClaims(token);
  if (error || !data?.claims?.sub) throw new Error("Unauthorized: session expirée, reconnectez-vous");
  return next({ context: { supabase, userId: data.claims.sub, claims: data.claims } });
});
