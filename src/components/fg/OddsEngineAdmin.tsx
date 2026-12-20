import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { db } from "@/lib/db";
import { DEFAULT_SETTINGS, settingsQuery } from "@/lib/settings";
import { normalizeConfig, type OddsConfig } from "@/lib/odds-engine";
import { applyOddsToAll } from "@/lib/bets.functions";
import { useMatches } from "@/lib/use-matches";

type Draft = { enabled: boolean; mode: OddsConfig["mode"]; reference: string; min: string; max: string; values: string; snap: boolean; sensitivity: number; protect: boolean };
const toDraft = (c: OddsConfig): Draft => ({ enabled: c.enabled, mode: c.mode, reference: String(c.reference), min: String(c.min), max: String(c.max), values: c.values.map((v) => v.toFixed(2)).join("  "), snap: c.snap, sensitivity: c.sensitivity, protect: c.protect });
const n = (v: string) => Number(v.replace(",", "."));
const field = "num mt-1 h-12 w-full min-w-0 rounded-2xl border-2 border-edge bg-background px-3 text-sm font-bold text-foreground outline-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge";

/** Réglages centralisés du générateur de cotes football : enregistrés une fois, appliqués par le serveur à tous les matchs. */
export function OddsEngineAdmin() {
  const qc = useQueryClient();
  const saved = (useQuery(settingsQuery).data ?? DEFAULT_SETTINGS).odds_engine;
  const [d, setD] = useState<Draft>(() => toDraft(saved));
  useEffect(() => { setD(toDraft(saved)); }, [saved.version, saved.updated_at]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const { list } = useMatches();
  const applyFn = useServerFn(applyOddsToAll);

  const build = (): OddsConfig | string => {
    const min = n(d.min), max = n(d.max), ref = n(d.reference);
    if (!(min >= 1.01)) return "La cote minimale doit être d'au moins 1,01.";
    if (!(max >= min)) return "La cote maximale doit être supérieure ou égale à la cote minimale.";
    if (max > 1000) return "La cote maximale ne peut pas dépasser 1000.";
    if (d.mode === "reference" && !(ref >= min && ref <= max)) return "La cote de référence doit être comprise entre le minimum et le maximum.";
    const values = d.values.split(/[\s;]+/).filter(Boolean).map(n);
    if (values.some((v) => !(v >= 1.01))) return "Chaque valeur de référence doit être un nombre d'au moins 1,01.";
    if (d.snap && !values.some((v) => v >= min && v <= max)) return "Aucune valeur de référence n'est comprise entre le minimum et le maximum.";
    return normalizeConfig({ enabled: d.enabled, mode: d.mode, reference: d.mode === "reference" ? ref : Math.min(max, Math.max(min, ref || min)), min, max, values, snap: d.snap, sensitivity: d.sensitivity, protect: d.protect });
  };
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["settings"] }); void qc.invalidateQueries({ queryKey: ["matches"] }); void qc.invalidateQueries({ queryKey: ["admin", "odds_history"] }); };
  const save = useMutation({
    mutationFn: async (c: OddsConfig) => { const { error } = await db.rpc("admin_set_odds_engine", { _value: c }); if (error) throw error; },
    onSuccess: () => { toast.success("Réglages enregistrés", { description: "Ils s'appliquent à tous les matchs." }); refresh(); },
    onError: (e: { message?: string }) => toast.error("Enregistrement impossible", { description: /admin_set_odds_engine|schema cache/i.test(e.message ?? "") ? "Exécutez d'abord sql/pending/001-generateur-cotes.sql dans votre base." : "Réservé à l'administrateur." }),
  });
  const apply = useMutation({
    mutationFn: async () => { const c = build(); if (typeof c === "string") throw new Error(c); const { error } = await db.rpc("admin_set_odds_engine", { _value: c }); if (error) throw new Error("Enregistrement impossible."); const r = await applyFn(); if (!r.ok) throw new Error(r.message); return r; },
    onSuccess: (r) => { toast.success(`Cotes recalculées pour ${r.matches} matchs`, { description: `${r.options} options, de ${r.low.toFixed(2)} à ${r.high.toFixed(2)} (réglages n° ${r.version}).` }); refresh(); },
    onError: (e: Error) => { toast.error("Application impossible", { description: e.message }); refresh(); },
  });
  const onSave = () => { const c = build(); if (typeof c === "string") { toast.error(c); return; } save.mutate(c); };
  const history = useQuery({
    queryKey: ["admin", "odds_history"],
    queryFn: async () => { const { data } = await db.from("odds_config_history").select("version, config, changed_at").order("version", { ascending: false }).limit(6); return (data ?? []) as { version: number; config: OddsConfig; changed_at: string }[]; },
  });
  const sample = list.filter((m) => m.gen).slice(0, 4);
  const busy = save.isPending || apply.isPending;

  return (
    <section className="ink-card space-y-4 p-4">
      <div>
        <h2 className="font-display text-lg font-extrabold">Générateur de cotes Christmas Free Gain</h2>
        <p className="mt-1 text-xs text-muted-foreground">Christmas Free Gain calcule ses propres cotes pour tous les matchs de football et tous les marchés. Les cotes du fournisseur ne sont plus affichées ; elles servent seulement à estimer la force des équipes.</p>
      </div>
      <label className="flex min-h-12 items-center justify-between gap-3 rounded-2xl border-2 border-edge bg-background px-3 text-sm font-bold">
        <span>Génération personnalisée {saved.enabled ? "(active)" : "(désactivée)"}</span>
        <input type="checkbox" checked={d.enabled} onChange={(e) => set({ enabled: e.target.checked })} className="size-5 accent-[var(--color-primary)]" />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="text-xs font-semibold">Cote minimale<input inputMode="decimal" value={d.min} onChange={(e) => set({ min: e.target.value })} className={field} /></label>
        <label className="text-xs font-semibold">Cote maximale<input inputMode="decimal" value={d.max} onChange={(e) => set({ max: e.target.value })} className={field} /></label>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-xs font-semibold">Méthode de calcul</legend>
        <div className="grid grid-cols-2 gap-2">
          {([["range", "Intervalle"], ["reference", "Cote de référence"]] as const).map(([k, l]) => (
            <button key={k} type="button" aria-pressed={d.mode === k} onClick={() => set({ mode: k })} className={"min-h-12 rounded-2xl border-2 border-edge px-2 text-xs font-bold " + (d.mode === k ? "bg-fg-yellow text-ink" : "bg-background")}>{l}</button>
          ))}
        </div>
        <p className="text-[11px] text-muted-foreground">{d.mode === "range" ? "Les cotes se répartissent entre le minimum et le maximum : le favori reçoit une cote basse, l'outsider une cote haute." : "Les cotes tournent autour de la cote de référence : un peu moins pour le favori, un peu plus pour l'outsider."}</p>
        {d.mode === "reference" && <label className="block text-xs font-semibold">Cote de référence<input inputMode="decimal" value={d.reference} onChange={(e) => set({ reference: e.target.value })} className={field} /></label>}
      </fieldset>

      <label className="block text-xs font-semibold">Écart entre favori et outsider : <span className="num">{d.sensitivity}</span> %
        <input type="range" min={0} max={100} step={5} value={d.sensitivity} onChange={(e) => set({ sensitivity: Number(e.target.value) })} className="mt-2 h-8 w-full accent-[var(--color-primary)]" />
        <span className="mt-1 block text-[11px] font-normal text-muted-foreground">0 % : presque la même cote partout. 100 % : écarts maximaux d'un match et d'une option à l'autre.</span>
      </label>

      <label className="block text-xs font-semibold">Valeurs de référence (séparées par un espace)
        <input inputMode="decimal" value={d.values} onChange={(e) => set({ values: e.target.value })} className={field} />
      </label>
      <label className="flex min-h-12 items-center justify-between gap-3 text-sm"><span>N'utiliser que ces valeurs <span className="block text-[11px] text-muted-foreground">Chaque cote calculée prend la valeur de référence la plus proche.</span></span>
        <input type="checkbox" checked={d.snap} onChange={(e) => set({ snap: e.target.checked })} className="size-5 shrink-0 accent-[var(--color-primary)]" /></label>
      <label className="flex min-h-12 items-center justify-between gap-3 text-sm"><span>Protection <span className="block text-[11px] text-muted-foreground">Aucune cote n'est plus généreuse que la chance réelle du résultat. Une option est fermée si même la cote minimale serait trop généreuse.</span></span>
        <input type="checkbox" checked={d.protect} onChange={(e) => set({ protect: e.target.checked })} className="size-5 shrink-0 accent-[var(--color-primary)]" /></label>

      <div className="grid gap-2 sm:grid-cols-2">
        <button type="button" disabled={busy} onClick={onSave} className="ink-btn min-h-12 bg-fg-yellow px-3 text-sm font-bold text-ink">{save.isPending ? "Enregistrement…" : "Enregistrer"}</button>
        <button type="button" disabled={busy} onClick={() => apply.mutate()} className="ink-btn min-h-12 bg-fg-red px-3 text-sm font-bold text-white">{apply.isPending ? "Calcul en cours…" : "Appliquer à tous les matchs"}</button>
      </div>

      {saved.enabled && sample.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-xs font-semibold">Aperçu (1 · X · 2)</div>
          {sample.map((m) => (
            <div key={m.id} className="flex items-center justify-between gap-2 rounded-xl bg-muted px-3 py-2 text-xs">
              <span className="min-w-0 truncate">{m.home.name} – {m.away.name}</span>
              <span className="num shrink-0 font-bold">{(m.odds ?? []).map((o) => (o > 1 ? o.toFixed(2) : "fermé")).join(" · ")}</span>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-1.5">
        <div className="text-xs font-semibold">Historique des réglages</div>
        {!history.data?.length && <p className="text-[11px] text-muted-foreground">Aucun réglage enregistré pour l'instant.</p>}
        {history.data?.map((h) => { const c = normalizeConfig(h.config); return (
          <div key={h.version} className="flex flex-wrap items-center justify-between gap-x-3 rounded-xl bg-muted px-3 py-2 text-[11px]">
            <span className="num font-bold">n° {h.version} · {new Date(h.changed_at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</span>
            <span className="num">{c.enabled ? "actif" : "désactivé"} · {c.min.toFixed(2)} à {c.max.toFixed(2)} · {c.mode === "reference" ? `réf. ${c.reference.toFixed(2)}` : "intervalle"}</span>
          </div>
        ); })}
      </div>
    </section>
  );
}
