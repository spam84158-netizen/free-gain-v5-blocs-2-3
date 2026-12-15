import { createMiddleware } from "@tanstack/react-start";
import { supabase, supabaseConfigured } from "./client";

// Enregistré dans src/start.ts (functionMiddleware) : sans lui, le navigateur n'envoie pas la session
// du joueur aux fonctions serveur (coupons, cotes, paiement).
export const attachSupabaseAuth = createMiddleware({ type: "function" }).client(async ({ next }) => {
  if (!supabaseConfigured) return next();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return next({ headers: token ? { Authorization: `Bearer ${token}` } : {} });
});
