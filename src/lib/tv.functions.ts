import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { requireUser } from "./user-auth-middleware";
import { supabaseAdminClient } from "./supabase-admin.server";
import { secret } from "./secrets.server";
import { TV_COLUMNS, parseTeams, parseYoutubeId, thumbOf, type TvStatus, type TvStream } from "./tv";

// FREE GAIN TV — côté serveur. Sources : YouTube uniquement (lecteur officiel intégrable).
// Clé gratuite YOUTUBE_API_KEY (Google Cloud → API YouTube Data v3, quota gratuit 10 000 unités/jour) = secret du Worker, jamais dans le code.
// Sans clé : l'ajout manuel fonctionne (vérification par oEmbed, sans clé) ; la recherche et la synchro automatiques sont désactivées.

const YT = "https://www.googleapis.com/youtube/v3";
const SYNC_EVERY_MS = 15 * 60_000; // synchro automatique au plus toutes les 15 min (≈ 2 unités de quota par chaîne)
const MAX_CHANNELS = 12;

export type TvChannel = { id: string; label: string };
export type TvConfig = { channels: TvChannel[]; sync?: { at: string; ok: boolean; note: string } | undefined };
export type VerifyResult = {
  videoId: string; ok: boolean; reason?: string; title?: string | undefined; channel?: string | undefined; thumbnail?: string;
  status?: TvStatus | "not_live"; startsAt?: string | null; embeddable?: boolean | null; teams?: { home: string; away: string } | null; mode: "api" | "oembed";
};
export type Candidate = { videoId: string; title: string; channel: string; thumbnail: string; status: "live" | "upcoming"; startsAt: string | null };

type Admin = SupabaseClient<Database>;
// La table tv_streams n'est pas dans les types générés : vue non typée, comme src/lib/db.ts côté navigateur.
const loose = (c: Admin) => c as unknown as SupabaseClient;

async function assertAdmin(supabase: SupabaseClient<Database>, userId: string) {
  const { data } = await supabase.rpc("is_admin", { _user_id: userId });
  if (!data) throw new Error("Réservé à l'administrateur.");
}

async function yt<T>(path: string, params: Record<string, string>): Promise<T> {
  const key = secret("YOUTUBE_API_KEY");
  if (!key) throw new Error("NO_KEY");
  const url = `${YT}/${path}?${new URLSearchParams({ ...params, key })}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!r.ok) {
    const body = (await r.json().catch(() => null)) as { error?: { message?: string; errors?: { reason?: string }[] } } | null;
    const reason = body?.error?.errors?.[0]?.reason;
    if (reason === "quotaExceeded" || reason === "dailyLimitExceeded") throw new Error("Quota gratuit YouTube atteint pour aujourd'hui : réessayez demain ou ajoutez les matchs à la main.");
    if (r.status === 400 || r.status === 403) throw new Error(`Clé YouTube refusée (${reason ?? r.status}). Vérifiez YOUTUBE_API_KEY et que l'API YouTube Data v3 est activée.`);
    throw new Error(`YouTube a répondu ${r.status}.`);
  }
  return (await r.json()) as T;
}

type YtVideo = {
  id: string;
  snippet?: { title?: string; channelTitle?: string; liveBroadcastContent?: string; thumbnails?: Record<string, { url: string }> };
  status?: { privacyStatus?: string; embeddable?: boolean; uploadStatus?: string };
  liveStreamingDetails?: { scheduledStartTime?: string; actualStartTime?: string; actualEndTime?: string };
};

async function fetchVideos(ids: string[]): Promise<YtVideo[]> {
  const out: YtVideo[] = [];
  for (let i = 0; i < ids.length; i += 50) {
    const r = await yt<{ items?: YtVideo[] }>("videos", { part: "snippet,status,liveStreamingDetails", id: ids.slice(i, i + 50).join(","), maxResults: "50" });
    out.push(...(r.items ?? []));
  }
  return out;
}

function classify(v: YtVideo): { status: TvStatus | "not_live"; startsAt: string | null } {
  const lsd = v.liveStreamingDetails;
  const b = v.snippet?.liveBroadcastContent;
  const startsAt = lsd?.actualStartTime ?? lsd?.scheduledStartTime ?? null;
  if (b === "live") return { status: "live", startsAt };
  if (b === "upcoming") return { status: "upcoming", startsAt };
  if (lsd?.actualEndTime) return { status: "finished", startsAt };
  return { status: "not_live", startsAt: null }; // vidéo ordinaire : ce n'est pas un direct
}

const pickThumb = (v: YtVideo) => v.snippet?.thumbnails?.["high"]?.url ?? v.snippet?.thumbnails?.["medium"]?.url ?? thumbOf(v.id);

/** Vérifie un lien : public, intégrable, direct ou programmé. Avec clé → API ; sans clé → oEmbed (intégrable ? mais pas de statut direct). */
async function verifyVideo(videoId: string): Promise<VerifyResult> {
  if (secret("YOUTUBE_API_KEY")) {
    try {
      const [v] = await fetchVideos([videoId]);
      if (!v) return { videoId, ok: false, reason: "Vidéo introuvable, privée ou supprimée.", mode: "api" };
      const privacy = v.status?.privacyStatus;
      if (privacy && privacy !== "public") return { videoId, ok: false, reason: "La vidéo n'est pas publique.", mode: "api" };
      if (v.status?.embeddable === false) return { videoId, ok: false, reason: "Le diffuseur interdit l'intégration de cette vidéo sur d'autres sites.", embeddable: false, title: v.snippet?.title, channel: v.snippet?.channelTitle, mode: "api" };
      const c = classify(v);
      const title = v.snippet?.title ?? "";
      return { videoId, ok: true, title, channel: v.snippet?.channelTitle, thumbnail: pickThumb(v), status: c.status, startsAt: c.startsAt, embeddable: true, teams: parseTeams(title), mode: "api" };
    } catch (e) {
      if ((e as Error).message !== "NO_KEY") return { videoId, ok: false, reason: (e as Error).message, mode: "api" };
    }
  }
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`, { signal: AbortSignal.timeout(8_000) });
    if (r.status === 401 || r.status === 403) return { videoId, ok: false, reason: "Intégration interdite par le diffuseur (ou vidéo non publique).", embeddable: false, mode: "oembed" };
    if (r.status === 404) return { videoId, ok: false, reason: "Vidéo introuvable, privée ou supprimée.", mode: "oembed" };
    if (!r.ok) return { videoId, ok: false, reason: `Vérification impossible (YouTube ${r.status}).`, mode: "oembed" };
    const j = (await r.json()) as { title?: string; author_name?: string };
    const title = j.title ?? "";
    return { videoId, ok: true, title, channel: j.author_name, thumbnail: thumbOf(videoId), embeddable: true, teams: parseTeams(title), mode: "oembed" };
  } catch {
    return { videoId, ok: false, reason: "YouTube ne répond pas depuis le serveur. Réessayez.", mode: "oembed" };
  }
}

async function readConfig(c: Admin): Promise<TvConfig> {
  const { data } = await loose(c).from("app_settings").select("value").eq("key", "tv_config").maybeSingle();
  const v = (data?.value ?? {}) as Partial<TvConfig>;
  return { channels: Array.isArray(v.channels) ? v.channels.filter((x) => x && typeof x.id === "string") : [], sync: v.sync };
}
async function writeConfig(c: Admin, cfg: TvConfig) {
  const { error } = await loose(c).from("app_settings").upsert({ key: "tv_config", value: cfg, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw new Error(error.message);
}

/** « UCxxxx » tel quel ; « @nom » ou lien de chaîne → identifiant via channels.list (1 unité). */
async function resolveChannelId(raw: string): Promise<string | null> {
  const s = raw.trim();
  if (/^UC[A-Za-z0-9_-]{22}$/.test(s)) return s;
  const m = s.match(/youtube\.com\/(?:channel\/(UC[A-Za-z0-9_-]{22})|(@[A-Za-z0-9._-]+))/i);
  if (m?.[1]) return m[1];
  const handle = m?.[2] ?? (/^@[A-Za-z0-9._-]+$/.test(s) ? s : null);
  if (!handle) return null;
  const r = await yt<{ items?: { id: string }[] }>("channels", { part: "id", forHandle: handle });
  return r.items?.[0]?.id ?? null;
}

type SyncReport = { checked: number; added: number; updated: number; removed: number; note: string };

/** Surveille les chaînes officielles configurées + rafraîchit les diffusions déjà au catalogue. Quota : ≈ 2 unités par chaîne. */
async function runSync(c: Admin): Promise<SyncReport> {
  const cfg = await readConfig(c);
  const report: SyncReport = { checked: 0, added: 0, updated: 0, removed: 0, note: "" };
  const db = loose(c);

  // 1) Candidats : les dernières vidéos publiées par chaque chaîne officielle (les directs y figurent dès qu'ils sont programmés).
  const candidates = new Set<string>();
  for (const ch of cfg.channels.slice(0, MAX_CHANNELS)) {
    const id = await resolveChannelId(ch.id).catch(() => null);
    if (!id) continue;
    try {
      const r = await yt<{ items?: { contentDetails?: { videoId?: string } }[] }>("playlistItems", { part: "contentDetails", playlistId: `UU${id.slice(2)}`, maxResults: "15" });
      for (const it of r.items ?? []) if (it.contentDetails?.videoId) candidates.add(it.contentDetails.videoId);
    } catch (e) { if ((e as Error).message === "NO_KEY") throw e; report.note = (e as Error).message; }
  }

  // 2) Diffusions déjà au catalogue, non terminées (ou rediffusions autorisées) : on remet leur statut à jour.
  const { data: existing } = await db.from("tv_streams").select("id, video_id, status, origin, title, is_active, home_name, away_name");
  const known = new Map((existing ?? []).map((r: { video_id: string }) => [r.video_id, r as { id: string; video_id: string; status: TvStatus; origin: string; title: string | null; is_active: boolean; home_name: string | null; away_name: string | null }]));
  for (const [vid, r] of known) if (r.status !== "finished") candidates.add(vid);

  const videos = await fetchVideos([...candidates]);
  report.checked = videos.length;
  const returned = new Set(videos.map((v) => v.id));

  for (const v of videos) {
    const row = known.get(v.id);
    const c2 = classify(v);
    const publicOk = (v.status?.privacyStatus ?? "public") === "public" && v.status?.embeddable !== false;
    if (row) {
      if (!publicOk) { await db.from("tv_streams").update({ is_active: false, embeddable: false, verified_at: new Date().toISOString() }).eq("id", row.id); report.removed++; continue; }
      if (c2.status === "not_live") continue;
      await db.from("tv_streams").update({ status: c2.status, starts_at: c2.startsAt, embeddable: true, verified_at: new Date().toISOString() }).eq("id", row.id);
      report.updated++;
      continue;
    }
    // Nouvelle vidéo : on n'importe que les directs / programmations publics, intégrables, dont le titre ressemble à un match.
    if (!publicOk || (c2.status !== "live" && c2.status !== "upcoming")) continue;
    const title = v.snippet?.title ?? "";
    const teams = parseTeams(title);
    if (!teams) continue; // pas de match identifiable : on n'invente rien (l'admin peut l'ajouter à la main)
    const { error } = await db.from("tv_streams").insert({
      video_id: v.id, title: title.slice(0, 200), home_name: teams.home, away_name: teams.away, poster_url: pickThumb(v),
      channel_title: (v.snippet?.channelTitle ?? "").slice(0, 120) || null, status: c2.status, starts_at: c2.startsAt,
      embeddable: true, origin: "auto", is_active: true, verified_at: new Date().toISOString(),
    });
    if (!error) report.added++;
  }
  // Vidéo du catalogue que YouTube ne renvoie plus (supprimée / privée) : on la masque.
  for (const [vid, r] of known) {
    if (r.status !== "finished" && !returned.has(vid) && r.is_active) {
      await db.from("tv_streams").update({ is_active: false, embeddable: false, verified_at: new Date().toISOString() }).eq("id", r.id);
      report.removed++;
    }
  }
  return report;
}

async function syncAndRecord(c: Admin): Promise<SyncReport> {
  const cfg = await readConfig(c);
  try {
    const rep = await runSync(c);
    const note = `${rep.checked} vérifiée(s), ${rep.added} ajoutée(s), ${rep.updated} mise(s) à jour, ${rep.removed} masquée(s).${rep.note ? ` ${rep.note}` : ""}`;
    await writeConfig(c, { ...cfg, sync: { at: new Date().toISOString(), ok: true, note } });
    return { ...rep, note };
  } catch (e) {
    const note = (e as Error).message === "NO_KEY" ? "Aucune clé YOUTUBE_API_KEY dans les secrets du Worker : synchronisation automatique inactive." : (e as Error).message;
    await writeConfig(c, { ...cfg, sync: { at: new Date().toISOString(), ok: false, note } }).catch(() => undefined);
    throw new Error(note);
  }
}

const visible = (s: TvStream) => s.is_active && s.embeddable !== false && (s.status !== "finished" || s.replay_allowed);

/** Catalogue public. Déclenche, au plus toutes les 15 min, une synchronisation (si des chaînes et une clé sont configurées). */
export const getTvCatalog = createServerFn({ method: "GET" }).handler(async (): Promise<{ streams: TvStream[]; error?: string }> => {
  let c: Admin;
  try { c = supabaseAdminClient(); } catch { return { streams: [], error: "Service momentanément indisponible." }; }
  try {
    if (secret("YOUTUBE_API_KEY")) {
      const cfg = await readConfig(c);
      const last = cfg.sync?.at ? Date.parse(cfg.sync.at) : 0;
      if (cfg.channels.length && Date.now() - last > SYNC_EVERY_MS) await syncAndRecord(c).catch(() => undefined);
    }
    const { data, error } = await loose(c).from("tv_streams").select(TV_COLUMNS).eq("is_active", true).order("starts_at", { ascending: true, nullsFirst: false }).limit(200);
    if (error) return { streams: [], error: "Le catalogue TV n'est pas encore installé (script SQL 014 à exécuter)." };
    return { streams: ((data ?? []) as TvStream[]).filter(visible) };
  } catch {
    return { streams: [], error: "Catalogue momentanément indisponible." };
  }
});

export const tvAdminStatus = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }): Promise<{ hasKey: boolean; config: TvConfig }> => {
    await assertAdmin(context.supabase, context.userId);
    return { hasKey: !!secret("YOUTUBE_API_KEY"), config: await readConfig(supabaseAdminClient()) };
  });

export const tvSaveChannels = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator((d: { channels: TvChannel[] }) => ({
    channels: (Array.isArray(d?.channels) ? d.channels : []).slice(0, MAX_CHANNELS).map((x) => ({ id: String(x?.id ?? "").trim().slice(0, 200), label: String(x?.label ?? "").trim().slice(0, 80) })).filter((x) => x.id),
  }))
  .handler(async ({ data, context }): Promise<TvConfig> => {
    await assertAdmin(context.supabase, context.userId);
    const c = supabaseAdminClient();
    const cfg = await readConfig(c);
    const next = { ...cfg, channels: data.channels };
    await writeConfig(c, next);
    return next;
  });

export const tvVerifyLink = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator((d: { url: string }) => ({ url: String(d?.url ?? "").slice(0, 500) }))
  .handler(async ({ data, context }): Promise<VerifyResult> => {
    await assertAdmin(context.supabase, context.userId);
    const id = parseYoutubeId(data.url);
    if (!id) return { videoId: "", ok: false, reason: "Lien non reconnu : collez un lien YouTube (watch, youtu.be ou live).", mode: "oembed" };
    return verifyVideo(id);
  });

export const tvSearchLive = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator((d: { q: string; kind: "live" | "upcoming" }) => ({ q: String(d?.q ?? "").trim().slice(0, 100), kind: d?.kind === "upcoming" ? ("upcoming" as const) : ("live" as const) }))
  .handler(async ({ data, context }): Promise<Candidate[]> => {
    await assertAdmin(context.supabase, context.userId);
    if (!data.q) throw new Error("Saisissez une recherche (ex. nom d'une équipe ou d'une compétition).");
    if (!secret("YOUTUBE_API_KEY")) throw new Error("Recherche indisponible : ajoutez le secret YOUTUBE_API_KEY (gratuit) ou collez un lien à la main.");
    // 100 unités de quota par recherche : action volontairement manuelle.
    const r = await yt<{ items?: { id: { videoId: string } }[] }>("search", { part: "id", type: "video", eventType: data.kind, videoEmbeddable: "true", q: data.q, maxResults: "10" });
    const ids = (r.items ?? []).map((i) => i.id.videoId).filter(Boolean);
    if (!ids.length) return [];
    const vids = await fetchVideos(ids);
    const out: Candidate[] = [];
    for (const v of vids) {
      const cl = classify(v);
      if (v.status?.privacyStatus !== "public" || v.status?.embeddable === false) continue;
      if (cl.status !== "live" && cl.status !== "upcoming") continue;
      out.push({ videoId: v.id, title: v.snippet?.title ?? "", channel: v.snippet?.channelTitle ?? "", thumbnail: pickThumb(v), status: cl.status, startsAt: cl.startsAt });
    }
    return out;
  });

export const tvSyncNow = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }): Promise<SyncReport> => {
    await assertAdmin(context.supabase, context.userId);
    return syncAndRecord(supabaseAdminClient());
  });
