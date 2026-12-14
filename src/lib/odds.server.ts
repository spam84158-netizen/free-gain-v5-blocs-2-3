// Lecture des réglages du générateur de cotes (ligne `odds_engine` de app_settings).
import { normalizeConfig, type OddsConfig } from "./odds-engine";

/** null = réglages illisibles : l'appelant n'affiche alors aucune cote (jamais celles du fournisseur par défaut). */
export async function loadOddsConfig(authorization?: string | null): Promise<OddsConfig | null> {
  const url = process.env["SUPABASE_URL"]?.replace(/\/+$/, ""), key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return null;
  const read = async (auth?: string | null) => {
    const headers: Record<string, string> = { apikey: key, Accept: "application/json" };
    if (auth) headers["Authorization"] = auth; else if (!key.startsWith("sb_")) headers["Authorization"] = `Bearer ${key}`;
    const r = await fetch(`${url}/rest/v1/app_settings?key=eq.odds_engine&select=value`, { headers });
    if (!r.ok) return undefined;
    const rows = (await r.json()) as { value?: unknown }[];
    // Ligne absente (script SQL-V38 pas encore exécuté) : générateur désactivé.
    return normalizeConfig(rows[0]?.value);
  };
  try {
    return (authorization ? await read(authorization) : undefined) ?? (await read()) ?? null;
  } catch { return null; }
}
