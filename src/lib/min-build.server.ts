// Numéro de build minimum exigé, lu dans la base (app_settings.key = 'min_build', valeur {"build": N}).
// Mis en cache 60 s ; en cas d'erreur de lecture on laisse passer (jamais de blocage par accident).
import { supabaseServerEnv } from "./supabase-env.server";

let cache: { at: number; build: number } | null = null;

export async function getMinBuild(): Promise<number> {
  if (cache && Date.now() - cache.at < 60_000) return cache.build;
  let build = cache?.build ?? 0;
  try {
    const env = supabaseServerEnv();
    if (env) {
      const r = await fetch(`${env.url}/rest/v1/app_settings?key=eq.min_build&select=value`, { headers: { apikey: env.key } });
      if (r.ok) {
        const rows = (await r.json()) as { value?: { build?: number } }[];
        const n = Number(rows?.[0]?.value?.build);
        build = Number.isFinite(n) ? n : 0;
      }
    }
  } catch { /* fail-open */ }
  cache = { at: Date.now(), build };
  return build;
}

/**
 * Vrai si la requête vient d'un client trop ancien ET qu'elle touche une fonction sensible.
 * Mise à jour « souple » : la lecture (matchs en direct, pages) reste possible ; seuls les appels qui
 * écrivent (paris, dépôts Wave, assistant, cotes) sont refusés tant que l'application n'est pas à jour.
 */
export async function isOutdatedClient(request: Request): Promise<boolean> {
  const path = new URL(request.url).pathname;
  if (!path.startsWith("/_serverFn")) return false;
  if (request.method === "GET" || request.method === "HEAD") return false;
  const min = await getMinBuild();
  if (min <= 0) return false;
  const build = Number(request.headers.get("x-app-build") ?? 0);
  return !(build >= min);
}
