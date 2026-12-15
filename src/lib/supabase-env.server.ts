// Adresse et clé publique de la base, côté serveur.
// Sur le Worker de production, SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY ne sont pas toujours définies :
// on se rabat alors sur les valeurs VITE_* (inscrites dans le code au moment de la compilation) ou sur
// l'identifiant du projet. Sans ce repli, les fonctions serveur des cotes et des coupons échouaient
// avec une erreur de configuration.
type Env = Record<string, string | undefined>;
const first = (...values: (string | undefined)[]) => values.map((v) => v?.trim()).find((v) => !!v);

export function resolveSupabaseEnv(runtime: Env, build: Env): { url: string; key: string } | null {
  const projectId = first(runtime["SUPABASE_PROJECT_ID"], runtime["VITE_SUPABASE_PROJECT_ID"], build["VITE_SUPABASE_PROJECT_ID"]);
  const url = first(runtime["SUPABASE_URL"], runtime["VITE_SUPABASE_URL"], build["VITE_SUPABASE_URL"], projectId ? `https://${projectId}.supabase.co` : undefined);
  const key = first(
    runtime["SUPABASE_PUBLISHABLE_KEY"], runtime["SUPABASE_ANON_KEY"], runtime["VITE_SUPABASE_PUBLISHABLE_KEY"], runtime["VITE_SUPABASE_ANON_KEY"],
    build["VITE_SUPABASE_PUBLISHABLE_KEY"], build["VITE_SUPABASE_ANON_KEY"],
  );
  return url && key ? { url: url.replace(/\/+$/, ""), key } : null;
}

/** À appeler dans un gestionnaire serveur (jamais au chargement du fichier). null = configuration absente. */
export function supabaseServerEnv(): { url: string; key: string } | null {
  const runtime: Env = typeof process !== "undefined" && process.env ? (process.env as Env) : {};
  const build: Env = {
    VITE_SUPABASE_URL: import.meta.env["VITE_SUPABASE_URL"] as string | undefined,
    VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined,
    VITE_SUPABASE_ANON_KEY: import.meta.env["VITE_SUPABASE_ANON_KEY"] as string | undefined,
    VITE_SUPABASE_PROJECT_ID: import.meta.env["VITE_SUPABASE_PROJECT_ID"] as string | undefined,
  };
  return resolveSupabaseEnv(runtime, build);
}

/** fetch qui envoie la clé dans l'en-tête apikey ; les nouvelles clés (sb_…) ne sont jamais envoyées comme jeton. */
export function keyedFetch(key: string): typeof fetch {
  const opaque = key.startsWith("sb_");
  return (input, init) => {
    const headers = new Headers(typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined);
    if (init?.headers) new Headers(init.headers).forEach((value, name) => headers.set(name, value));
    if (opaque && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
    headers.set("apikey", key);
    return fetch(input, { ...init, headers });
  };
}
