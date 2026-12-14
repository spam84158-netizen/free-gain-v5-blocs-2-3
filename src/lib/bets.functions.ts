import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { findOption, fixtureInput, generateOdds } from "./odds-engine";
import { fetchFixtures } from "./fixtures.server";
import { loadOddsConfig } from "./odds.server";
import type { Selection, SelectionEvent } from "./sports";

const selection = z.object({
  id: z.string().min(3).max(200), matchId: z.string().min(1).max(40), label: z.string().max(80),
  market: z.string().max(120), odd: z.number().finite(), matchName: z.string().max(200),
});
const coupon = z.object({ id: z.string().regex(/^FG[A-Z0-9]{4,16}$/), kind: z.enum(["single", "combi"]), stake: z.number().int().min(100).max(100_000_000), selections: z.array(selection).min(1).max(30) });

export type PlaceBetResult =
  | { ok: true; version: number; selections: Selection[]; odd: number }
  /** Une ou plusieurs cotes ont changé : `updates` donne la cote actuelle (null = sélection fermée ou suspendue). */
  | { ok: false; code: "changed"; updates: { id: string; odd: number | null }[] }
  | { ok: false; code: "unavailable" | "db"; message: string };

/**
 * Enregistre un coupon. Quand le générateur est actif, chaque cote est RECALCULÉE ici, à partir des
 * données sportives du moment et des réglages enregistrés : la cote envoyée par le téléphone n'est
 * acceptée que si elle est identique. Le coupon garde la cote vérifiée et la version des réglages.
 */
export const placeBetFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => coupon.parse(d))
  .handler(async ({ data, context }): Promise<PlaceBetResult> => {
    const cfg = await loadOddsConfig(getRequestHeader("authorization"));
    if (!cfg) return { ok: false, code: "unavailable", message: "Réglages des cotes indisponibles : réessayez dans un instant." };
    type Sel = z.infer<typeof selection> & { gen?: { v: number; p: number; source: string }; ev?: SelectionEvent };
    const fixtures = await fetchFixtures();
    // Fiche réelle de la rencontre (équipes, logos, compétition, coup d'envoi) gardée dans le coupon.
    const stamp = (s: Sel): Sel => {
      const f = fixtures.find((x) => x.id === s.matchId);
      return f ? { ...s, ev: { home: f.home.name, away: f.away.name, homeLogo: f.home.logo, awayLogo: f.away.logo, league: f.league?.name ?? f.leagueName ?? "Football", start: f.start ?? "" } } : s;
    };
    let selections: Sel[] = data.selections.map(stamp);
    if (cfg.enabled) {
      if (!fixtures.length) return { ok: false, code: "unavailable", message: "Matchs indisponibles pour le moment : réessayez dans un instant." };
      const updates: { id: string; odd: number | null }[] = [];
      const checked: Sel[] = [];
      for (const s of selections) {
        const f = fixtures.find((x) => x.id === s.matchId);
        const opt = f ? findOption(f, s.id) : null;
        if (!f || !opt) { updates.push({ id: s.id, odd: null }); continue; }
        const g = generateOdds(fixtureInput(f), cfg);
        const odd = g.mk[opt.key]?.[opt.index] ?? null;
        if (odd === null || Math.abs(odd - s.odd) > 0.001) { updates.push({ id: s.id, odd }); continue; }
        checked.push({ ...s, odd, gen: { v: cfg.version, p: Math.round((g.model.probs[opt.key]?.[opt.index] ?? 0) * 10000) / 10000, source: g.model.source } });
      }
      if (updates.length) return { ok: false, code: "changed", updates };
      selections = checked;
    }
    const odd = Math.round(selections.reduce((a, b) => a * b.odd, 1) * 100) / 100;
    const { data: version, error } = await context.supabase.rpc("place_bet" as never, { _id: data.id, _kind: data.kind, _selections: selections, _stake: data.stake, _odd: odd } as never);
    if (error) return { ok: false, code: "db", message: error.message };
    return { ok: true, version: Number(version), selections, odd };
  });

/**
 * Admin : recalcule tout de suite les cotes de TOUS les matchs disponibles avec les réglages enregistrés
 * et en garde une trace (table odds_generated). La base n'accepte l'écriture que d'un administrateur.
 */
export const applyOddsToAll = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ok: boolean; message: string; matches: number; options: number; low: number; high: number; version: number }> => {
    const none = { matches: 0, options: 0, low: 0, high: 0, version: 0 };
    const cfg = await loadOddsConfig(getRequestHeader("authorization"));
    if (!cfg) return { ok: false, message: "Réglages des cotes illisibles.", ...none };
    if (!cfg.enabled) return { ok: false, message: "Activez d'abord la génération personnalisée, puis enregistrez.", ...none, version: cfg.version };
    const fixtures = await fetchFixtures();
    let options = 0, low = Infinity, high = 0;
    const rows = fixtures.map((f) => {
      const g = generateOdds(fixtureInput(f), cfg);
      for (const list of Object.values(g.mk)) for (const o of list) if (o !== null) { options++; low = Math.min(low, o); high = Math.max(high, o); }
      return {
        match_id: f.id, config_version: cfg.version, match_name: `${f.home.name} – ${f.away.name}`, league: f.league?.name ?? f.leagueId,
        source: g.model.source, inputs: { live: f.live, minute: f.minute ?? null, score: f.score ?? null, lambda: g.model.lambda }, odds: g.mk,
        generated_by: context.userId, generated_at: new Date().toISOString(),
      };
    });
    for (let i = 0; i < rows.length; i += 200) {
      const { error } = await context.supabase.from("odds_generated" as never).upsert(rows.slice(i, i + 200) as never, { onConflict: "match_id,config_version" });
      if (error) return { ok: false, message: /odds_generated/.test(error.message) ? "Table de suivi absente : exécutez sql/pending/001-generateur-cotes.sql." : "Écriture refusée : réservé à l'administrateur.", ...none, version: cfg.version };
    }
    return { ok: true, message: "Cotes recalculées", matches: rows.length, options, low: options ? low : 0, high, version: cfg.version };
  });
