// Client de la base Free Gain (Supabase du propriétaire en production).
// L'adresse et la clé publique viennent de VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY à la compilation,
// ou de SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY côté serveur.
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";
import { brokeredPreviewStorage } from "./preview-auth-storage";
import { APP_BUILD } from "../update";

const serverEnv = (name: string): string | undefined => (typeof process !== "undefined" && process.env ? process.env[name] : undefined);
const SUPABASE_URL = (import.meta.env["VITE_SUPABASE_URL"] as string | undefined) || serverEnv("SUPABASE_URL");
const SUPABASE_PUBLISHABLE_KEY =
  (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined) || (import.meta.env["VITE_SUPABASE_ANON_KEY"] as string | undefined) || serverEnv("SUPABASE_PUBLISHABLE_KEY");

/** Faux quand aucune base n'est branchée (aperçu de démonstration) : le site s'affiche alors sans compte ni solde. */
export const supabaseConfigured = !!SUPABASE_URL && !!SUPABASE_PUBLISHABLE_KEY;

// Les nouvelles clés (sb_…) ne sont pas des jetons : elles vont dans l'en-tête apikey, jamais dans Authorization.
function keyedFetch(key: string): typeof fetch {
  const opaque = key.startsWith("sb_");
  return (input, init) => {
    const headers = new Headers(typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined);
    if (init?.headers) new Headers(init.headers).forEach((value, name) => headers.set(name, value));
    if (opaque && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
    headers.set("apikey", key);
    // Chaque appel indique le numéro de build : la base refuse (HTTP 426) les retraits et les jeux d'une version trop ancienne.
    if (typeof window !== "undefined") headers.set("x-app-build", String(APP_BUILD));
    return fetch(input, { ...init, headers }).then((res) => {
      if (res.status === 426 && typeof window !== "undefined") announceUpdateRequired();
      return res;
    });
  };
}

let lastUpdateEvent = 0;
/** La base a refusé une action : on affiche l'écran « Mise à jour disponible » (au plus une fois toutes les 15 s). */
function announceUpdateRequired() {
  if (Date.now() - lastUpdateEvent < 15_000) return;
  lastUpdateEvent = Date.now();
  window.dispatchEvent(new CustomEvent("fg:update-required", { detail: { blocked: true } }));
}

function createSupabaseClient() {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    throw new Error("Base de données non configurée : VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY sont absentes.");
  }
  return createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    global: { fetch: keyedFetch(SUPABASE_PUBLISHABLE_KEY) },
    auth: { storage: brokeredPreviewStorage(), persistSession: true, autoRefreshToken: true },
  });
}

let client: ReturnType<typeof createSupabaseClient> | undefined;

/** Créé à la première utilisation. import { supabase } from "@/lib/supabase/client"; */
export const supabase = new Proxy({} as ReturnType<typeof createSupabaseClient>, {
  get(_, prop, receiver) {
    if (!client) client = createSupabaseClient();
    return Reflect.get(client, prop, receiver);
  },
});
