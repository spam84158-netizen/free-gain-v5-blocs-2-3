import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Check, Pencil, RefreshCw, Search, Trash2, Tv, X } from "lucide-react";
import { db } from "@/lib/db";
import { TV_COLUMNS, STATUS_LABEL, cleanHttpsUrl, matchName, parseYoutubeId, thumbOf, type TvStatus, type TvStream } from "@/lib/tv";
import { tvAdminStatus, tvSaveChannels, tvSearchLive, tvSyncNow, tvVerifyLink, type Candidate, type TvChannel, type VerifyResult } from "@/lib/tv.functions";
import { cn } from "@/lib/utils";

const errText = (e: unknown) => (e as { message?: string })?.message ?? "Réessayez dans un instant.";
const field = "min-h-11 w-full rounded-2xl border-2 border-edge bg-card px-3 text-base outline-none";

type Form = { id?: string; video_id: string; home_name: string; away_name: string; competition: string; home_logo: string; away_logo: string; poster_url: string; channel_title: string; status: TvStatus; starts_at: string; score_home: string; score_away: string; replay_allowed: boolean; title: string };
const empty: Form = { video_id: "", home_name: "", away_name: "", competition: "", home_logo: "", away_logo: "", poster_url: "", channel_title: "", status: "upcoming", starts_at: "", score_home: "", score_away: "", replay_allowed: false, title: "" };
const toLocal = (iso: string | null) => { if (!iso) return ""; const d = new Date(iso); if (Number.isNaN(d.getTime())) return ""; const p = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };

/** Onglet « TV » : chaînes officielles surveillées, recherche, ajout manuel vérifié, liste des diffusions. */
export function TvAdmin() {
  const qc = useQueryClient();
  const status = useServerFn(tvAdminStatus);
  const saveCh = useServerFn(tvSaveChannels);
  const verify = useServerFn(tvVerifyLink);
  const search = useServerFn(tvSearchLive);
  const sync = useServerFn(tvSyncNow);
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["admin", "tv"] }); void qc.invalidateQueries({ queryKey: ["tv"] }); };

  const st = useQuery({ queryKey: ["admin", "tv", "status"], queryFn: () => status() });
  const list = useQuery({
    queryKey: ["admin", "tv", "list"],
    queryFn: async (): Promise<TvStream[]> => { const { data, error } = await db.from("tv_streams").select(TV_COLUMNS).order("created_at", { ascending: false }).limit(200); if (error) throw error; return (data ?? []) as TvStream[]; },
  });

  const [channels, setChannels] = useState<TvChannel[] | null>(null);
  const chs = channels ?? st.data?.config.channels ?? [];
  const [newCh, setNewCh] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const saveChannels = useMutation({
    mutationFn: (c: TvChannel[]) => saveCh({ data: { channels: c } }),
    onSuccess: (cfg) => { setChannels(cfg.channels); toast.success("Chaînes enregistrées"); refresh(); },
    onError: (e) => toast.error("Enregistrement impossible", { description: errText(e) }),
  });
  const syncMut = useMutation({
    mutationFn: () => sync(),
    onSuccess: (r) => { toast.success("Synchronisation terminée", { description: r.note }); refresh(); },
    onError: (e) => toast.error("Synchronisation impossible", { description: errText(e) }),
  });

  const [q, setQ] = useState("");
  const [kind, setKind] = useState<"live" | "upcoming">("live");
  const [found, setFound] = useState<Candidate[] | null>(null);
  const searchMut = useMutation({
    mutationFn: () => search({ data: { q, kind } }),
    onSuccess: (r) => setFound(r),
    onError: (e) => toast.error("Recherche impossible", { description: errText(e) }),
  });

  const [url, setUrl] = useState("");
  const [form, setForm] = useState<Form | null>(null);
  const [check, setCheck] = useState<VerifyResult | null>(null);
  const verifyMut = useMutation({
    mutationFn: (link: string) => verify({ data: { url: link } }),
    onSuccess: (r) => {
      setCheck(r);
      if (!r.ok) { toast.error("Lien refusé", { description: r.reason }); return; }
      setForm((f) => ({
        ...(f ?? empty), video_id: r.videoId, title: r.title ?? "", channel_title: f?.channel_title || r.channel || "",
        home_name: f?.home_name || r.teams?.home || "", away_name: f?.away_name || r.teams?.away || "", poster_url: f?.poster_url || r.thumbnail || "",
        status: r.status === "live" || r.status === "upcoming" || r.status === "finished" ? r.status : f?.status ?? "upcoming", starts_at: f?.starts_at || toLocal(r.startsAt ?? null),
      }));
      if (r.status === "not_live") toast.warning("Cette vidéo n'est pas un direct", { description: "Elle peut être ajoutée comme rediffusion si le diffuseur l'autorise." });
    },
    onError: (e) => toast.error("Vérification impossible", { description: errText(e) }),
  });

  const save = useMutation({
    mutationFn: async (f: Form) => {
      const id = parseYoutubeId(f.video_id);
      if (!id) throw new Error("Identifiant vidéo invalide.");
      const home = f.home_name.trim(), away = f.away_name.trim();
      if (!!home !== !!away) throw new Error("Renseignez les deux équipes (ou aucune).");
      for (const [label, v] of [["Logo domicile", f.home_logo], ["Logo extérieur", f.away_logo], ["Affiche", f.poster_url]] as const) if (v.trim() && !cleanHttpsUrl(v)) throw new Error(`${label} : lien https:// requis.`);
      const num = (v: string) => (v.trim() === "" ? null : Math.max(0, Math.min(99, Math.floor(Number(v)))));
      const row = {
        video_id: id, title: f.title.trim().slice(0, 200) || null, home_name: home || null, away_name: away || null, competition: f.competition.trim() || null,
        home_logo: cleanHttpsUrl(f.home_logo), away_logo: cleanHttpsUrl(f.away_logo), poster_url: cleanHttpsUrl(f.poster_url) ?? thumbOf(id), channel_title: f.channel_title.trim() || null,
        status: f.status, starts_at: f.starts_at ? new Date(f.starts_at).toISOString() : null, score_home: num(f.score_home), score_away: num(f.score_away),
        replay_allowed: f.replay_allowed, embeddable: true, verified_at: new Date().toISOString(),
      };
      if (!row.title && !(home && away)) throw new Error("Indiquez les deux équipes ou un titre.");
      const r = f.id ? await db.from("tv_streams").update(row).eq("id", f.id) : await db.from("tv_streams").insert({ ...row, origin: "admin", is_active: true });
      if (r.error) throw new Error(r.error.code === "23505" ? "Cette vidéo est déjà au catalogue." : r.error.message);
    },
    onSuccess: () => { toast.success("Diffusion enregistrée"); setForm(null); setCheck(null); setUrl(""); refresh(); },
    onError: (e) => toast.error("Enregistrement impossible", { description: errText(e) }),
  });
  const toggle = useMutation({
    mutationFn: async (s: TvStream) => { const { error } = await db.from("tv_streams").update({ is_active: !s.is_active }).eq("id", s.id); if (error) throw error; },
    onSuccess: refresh, onError: (e) => toast.error("Action impossible", { description: errText(e) }),
  });
  const remove = useMutation({
    mutationFn: async (s: TvStream) => { const { error } = await db.from("tv_streams").delete().eq("id", s.id); if (error) throw error; },
    onSuccess: () => { toast.success("Entrée supprimée"); refresh(); }, onError: (e) => toast.error("Suppression impossible", { description: errText(e) }),
  });
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  const rows = list.data ?? [];
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...(f ?? empty), [k]: v }));
  const edit = (s: TvStream) => { setCheck(null); setUrl(`https://youtu.be/${s.video_id}`); setForm({ id: s.id, video_id: s.video_id, home_name: s.home_name ?? "", away_name: s.away_name ?? "", competition: s.competition ?? "", home_logo: s.home_logo ?? "", away_logo: s.away_logo ?? "", poster_url: s.poster_url ?? "", channel_title: s.channel_title ?? "", status: s.status, starts_at: toLocal(s.starts_at), score_home: s.score_home?.toString() ?? "", score_away: s.score_away?.toString() ?? "", replay_allowed: s.replay_allowed, title: s.title ?? "" }); };

  return (
    <div className="space-y-4">
      <section className="ink-card space-y-3 p-4">
        <div className="flex items-center gap-2 font-display text-base font-extrabold"><Tv className="size-5" />Recherche automatique</div>
        <p className="text-xs text-muted-foreground">Le site surveille les chaînes YouTube officielles ci-dessous (≈ 2 unités de quota gratuit par chaîne, au plus toutes les 15 min) et ajoute seulement les directs publics et intégrables dont le titre est de la forme « Équipe A vs Équipe B ». Rien n'est inventé.</p>
        {st.data && !st.data.hasKey && <p className="rounded-xl bg-fg-yellow p-2 text-xs font-semibold text-ink">Clé YouTube absente : ajoutez le secret <b>YOUTUBE_API_KEY</b> au Worker Cloudflare (clé gratuite, API YouTube Data v3). En attendant, utilisez l'ajout manuel ci-dessous.</p>}
        {st.isError && <p className="text-xs">Statut indisponible : {errText(st.error)}</p>}
        {chs.map((c, i) => (
          <div key={`${c.id}-${i}`} className="flex items-center gap-2 rounded-xl border-2 border-line p-2 text-sm">
            <span className="min-w-0 flex-1 truncate"><b>{c.label || c.id}</b>{c.label ? <span className="ml-1 text-xs text-muted-foreground">{c.id}</span> : null}</span>
            <button type="button" aria-label="Retirer la chaîne" onClick={() => saveChannels.mutate(chs.filter((_, j) => j !== i))} className="fg-iconbtn !size-8"><X className="size-4" /></button>
          </div>
        ))}
        <div className="grid gap-2">
          <input value={newCh} onChange={(e) => setNewCh(e.target.value)} placeholder="Chaîne officielle : @nom, lien ou identifiant UC…" aria-label="Chaîne YouTube" className={field} autoCapitalize="none" />
          <input value={newLabel} onChange={(e) => setNewLabel(e.target.value)} maxLength={80} placeholder="Nom affiché (facultatif)" aria-label="Nom de la chaîne" className={field} />
          <div className="flex gap-2">
            <button type="button" disabled={!newCh.trim() || saveChannels.isPending} onClick={() => { saveChannels.mutate([...chs, { id: newCh.trim(), label: newLabel.trim() }]); setNewCh(""); setNewLabel(""); }} className="ink-btn min-h-11 flex-1 bg-fg-yellow text-ink disabled:opacity-40">Ajouter la chaîne</button>
            <button type="button" disabled={syncMut.isPending} onClick={() => syncMut.mutate()} className="ink-btn min-h-11 flex-1 bg-card disabled:opacity-40"><RefreshCw className={cn("size-4", syncMut.isPending && "animate-spin")} />Synchroniser</button>
          </div>
        </div>
        {st.data?.config.sync && <p className={cn("text-xs", st.data.config.sync.ok ? "text-muted-foreground" : "text-loss")}>Dernière synchro : {new Date(st.data.config.sync.at).toLocaleString("fr-FR")} — {st.data.config.sync.note}</p>}
      </section>

      <section className="ink-card space-y-3 p-4">
        <div className="flex items-center gap-2 font-display text-base font-extrabold"><Search className="size-5" />Chercher un direct (100 unités de quota)</div>
        <div className="flex gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Équipe ou compétition" aria-label="Recherche de direct" className={field} />
          <select value={kind} onChange={(e) => setKind(e.target.value as "live" | "upcoming")} aria-label="Type" className="min-h-11 rounded-2xl border-2 border-edge bg-card px-2 text-sm"><option value="live">En direct</option><option value="upcoming">À venir</option></select>
        </div>
        <button type="button" disabled={!q.trim() || searchMut.isPending} onClick={() => searchMut.mutate()} className="ink-btn min-h-11 w-full bg-fg-yellow text-ink disabled:opacity-40">{searchMut.isPending ? "Recherche…" : "Rechercher"}</button>
        {found && found.length === 0 && <p className="text-sm text-muted-foreground">Aucun direct public et intégrable trouvé.</p>}
        {found?.map((c) => (
          <div key={c.videoId} className="flex items-center gap-2 rounded-xl border-2 border-line p-2">
            <img src={c.thumbnail} alt="" loading="lazy" className="h-12 w-20 shrink-0 rounded-lg object-cover" />
            <div className="min-w-0 flex-1"><div className="line-clamp-2 text-xs font-bold">{c.title}</div><div className="truncate text-[11px] text-muted-foreground">{c.channel}</div></div>
            <button type="button" onClick={() => { setUrl(`https://youtu.be/${c.videoId}`); verifyMut.mutate(`https://youtu.be/${c.videoId}`); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="ink-btn !min-h-9 shrink-0 bg-fg-yellow px-3 text-xs text-ink">Choisir</button>
          </div>
        ))}
      </section>

      <section className="ink-card space-y-3 p-4">
        <div className="font-display text-base font-extrabold">{form?.id ? "Modifier la diffusion" : "Ajouter un match manuellement"}</div>
        <div className="flex gap-2">
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Lien YouTube officiel du direct" aria-label="Lien YouTube" inputMode="url" autoCapitalize="none" className={field} />
          <button type="button" disabled={!url.trim() || verifyMut.isPending} onClick={() => verifyMut.mutate(url)} className="ink-btn min-h-11 shrink-0 bg-fg-yellow px-4 text-ink disabled:opacity-40">{verifyMut.isPending ? "…" : "Vérifier"}</button>
        </div>
        {check && <p className={cn("rounded-xl p-2 text-xs font-semibold", check.ok ? "bg-fg-green/20" : "bg-fg-red/15 text-loss")}>{check.ok ? <><Check className="mr-1 inline size-3.5" />Public et intégrable{check.mode === "api" && check.status ? ` · ${check.status === "not_live" ? "pas un direct" : STATUS_LABEL[check.status]}` : " (statut direct non vérifiable sans clé)"}{check.title ? ` · ${check.title}` : ""}</> : check.reason}</p>}
        {form && (check?.ok || form.id) && (
          <form onSubmit={(e) => { e.preventDefault(); save.mutate(form); }} className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <input value={form.home_name} onChange={(e) => set("home_name", e.target.value)} maxLength={80} placeholder="Équipe domicile" aria-label="Équipe domicile" className={field} />
              <input value={form.away_name} onChange={(e) => set("away_name", e.target.value)} maxLength={80} placeholder="Équipe extérieur" aria-label="Équipe extérieur" className={field} />
              <input value={form.home_logo} onChange={(e) => set("home_logo", e.target.value)} placeholder="Logo domicile https://" aria-label="Logo domicile" inputMode="url" className={field} />
              <input value={form.away_logo} onChange={(e) => set("away_logo", e.target.value)} placeholder="Logo extérieur https://" aria-label="Logo extérieur" inputMode="url" className={field} />
            </div>
            <input value={form.competition} onChange={(e) => set("competition", e.target.value)} maxLength={80} placeholder="Compétition" aria-label="Compétition" className={field} />
            <input value={form.title} onChange={(e) => set("title", e.target.value)} maxLength={200} placeholder="Titre (si les équipes sont inconnues)" aria-label="Titre" className={field} />
            <input value={form.poster_url} onChange={(e) => set("poster_url", e.target.value)} placeholder="Affiche https:// (vide = miniature YouTube)" aria-label="Affiche" inputMode="url" className={field} />
            <div className="grid grid-cols-2 gap-2">
              <select value={form.status} onChange={(e) => set("status", e.target.value as TvStatus)} aria-label="Statut" className="min-h-11 rounded-2xl border-2 border-edge bg-card px-2 text-sm">{(["upcoming", "live", "finished"] as const).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select>
              <input type="datetime-local" value={form.starts_at} onChange={(e) => set("starts_at", e.target.value)} aria-label="Date et heure" className={field} />
              <input value={form.score_home} onChange={(e) => set("score_home", e.target.value.replace(/\D/g, "").slice(0, 2))} inputMode="numeric" placeholder="Score domicile" aria-label="Score domicile" className={field} />
              <input value={form.score_away} onChange={(e) => set("score_away", e.target.value.replace(/\D/g, "").slice(0, 2))} inputMode="numeric" placeholder="Score extérieur" aria-label="Score extérieur" className={field} />
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.replay_allowed} onChange={(e) => set("replay_allowed", e.target.checked)} className="size-5" />Rediffusion autorisée par le diffuseur (affichée après le match)</label>
            <div className="flex gap-2">
              <button type="submit" disabled={save.isPending} className="ink-btn min-h-12 flex-1 bg-fg-yellow text-ink disabled:opacity-40">{save.isPending ? "Enregistrement…" : form.id ? "Enregistrer" : "Ajouter au catalogue"}</button>
              <button type="button" onClick={() => { setForm(null); setCheck(null); setUrl(""); }} className="ink-btn min-h-12 bg-card">Annuler</button>
            </div>
          </form>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="eyebrow">Diffusions ({rows.length})</h3>
        {list.isLoading && <p className="ink-card p-3 text-sm text-muted-foreground" role="status">Chargement…</p>}
        {list.isError && <p className="ink-card p-3 text-sm">Liste indisponible : exécutez d'abord <b>sql/pending/014-free-gain-tv.sql</b> dans Supabase. ({errText(list.error)})</p>}
        {!list.isLoading && !list.isError && rows.length === 0 && <p className="ink-card p-3 text-sm text-muted-foreground">Aucune diffusion. Ajoutez un lien officiel ou configurez une chaîne.</p>}
        {rows.map((s) => (
          <div key={s.id} className={cn("ink-card flex items-center gap-2 p-3", !s.is_active && "opacity-60")}>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold">{matchName(s)}</div>
              <div className="truncate text-[11px] text-muted-foreground">{STATUS_LABEL[s.status]} · {s.competition || s.channel_title || "—"} · {s.origin === "auto" ? "auto" : "manuel"}{s.embeddable === false ? " · intégration refusée" : ""}</div>
            </div>
            <button type="button" onClick={() => toggle.mutate(s)} aria-pressed={s.is_active} className={cn("press h-8 rounded-full border-2 border-edge px-2.5 text-[11px] font-bold", s.is_active ? "bg-fg-green text-ink" : "bg-card")}>{s.is_active ? "Active" : "Désactivée"}</button>
            <button type="button" aria-label="Modifier" onClick={() => { edit(s); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="fg-iconbtn !size-8"><Pencil className="size-4" /></button>
            {confirmDel === s.id
              ? <button type="button" onClick={() => { remove.mutate(s); setConfirmDel(null); }} className="press h-8 rounded-full bg-fg-red px-2.5 text-[11px] font-bold text-white">Confirmer</button>
              : <button type="button" aria-label="Supprimer" onClick={() => setConfirmDel(s.id)} className="fg-iconbtn !size-8"><Trash2 className="size-4" /></button>}
          </div>
        ))}
      </section>
    </div>
  );
}
