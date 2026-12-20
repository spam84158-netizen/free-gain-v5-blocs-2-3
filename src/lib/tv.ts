// FREE GAIN TV — types et outils partagés (navigateur + serveur). Aucune donnée fictive ici.

export type TvStatus = "upcoming" | "live" | "finished";

export type TvStream = {
  id: string;
  video_id: string;
  title: string | null;
  home_name: string | null;
  away_name: string | null;
  home_logo: string | null;
  away_logo: string | null;
  poster_url: string | null;
  competition: string | null;
  channel_title: string | null;
  status: TvStatus;
  starts_at: string | null;
  score_home: number | null;
  score_away: number | null;
  replay_allowed: boolean;
  is_active: boolean;
  embeddable: boolean | null;
  origin: "admin" | "auto";
};

export const TV_COLUMNS =
  "id, video_id, title, home_name, away_name, home_logo, away_logo, poster_url, competition, channel_title, status, starts_at, score_home, score_away, replay_allowed, is_active, embeddable, origin";

export const STATUS_LABEL: Record<TvStatus, string> = { live: "EN DIRECT", upcoming: "À VENIR", finished: "TERMINÉ" };

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com", "youtu.be"]);

/** Extrait l'identifiant d'une vidéo YouTube depuis un lien ou un identifiant seul. null = lien non reconnu / non sûr. */
export function parseYoutubeId(input: string): string | null {
  const raw = (input ?? "").trim();
  if (!raw) return null;
  if (VIDEO_ID.test(raw)) return raw;
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); } catch { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.toLowerCase();
  if (!HOSTS.has(host)) return null;
  let id: string | null = null;
  if (host === "youtu.be") id = u.pathname.split("/")[1] ?? null;
  else if (u.pathname === "/watch") id = u.searchParams.get("v");
  else {
    const m = u.pathname.match(/^\/(?:embed|live|shorts|v)\/([^/?#]+)/);
    id = m?.[1] ?? null;
  }
  return id && VIDEO_ID.test(id) ? id : null;
}

/** Le lien doit rester en HTTPS (logos, affiches). Chaîne vide → null. */
export function cleanHttpsUrl(v: string | null | undefined): string | null {
  const s = (v ?? "").trim();
  if (!s) return null;
  try { const u = new URL(s); return u.protocol === "https:" ? u.toString() : null; } catch { return null; }
}

export const thumbOf = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

/** Sépare « Équipe A vs Équipe B » d'un titre de vidéo. Renvoie null si le titre n'a pas la forme d'un match : aucune équipe n'est inventée. */
export function parseTeams(title: string): { home: string; away: string } | null {
  // On retire le préfixe/suffixe courant (compétition, date) pour isoler les deux noms.
  const t = title.replace(/\s+/g, " ").trim();
  const m = t.match(/^(?:.*?[:|–-]\s+)?([^|:–()[\]]{2,40}?)\s+(?:vs\.?|v\.?|contre|x|-|–)\s+([^|:–()[\]]{2,40}?)(?:\s*[|:(\[–-].*)?$/i);
  if (!m) return null;
  const home = m[1]!.trim();
  const away = m[2]!.trim();
  if (!home || !away || home.toLowerCase() === away.toLowerCase()) return null;
  return { home, away };
}

/** Message clair pour chaque code d'erreur du lecteur YouTube IFrame. */
export function playerErrorMessage(code: number): string {
  switch (code) {
    case 2: return "Ce lien vidéo n'est pas valide. Choisissez un autre match.";
    case 5: return "Le lecteur n'a pas pu lire cette vidéo sur votre appareil. Réessayez ou choisissez un autre match.";
    case 100: return "Cette diffusion est indisponible (terminée, privée ou retirée). Choisissez un autre match.";
    case 101:
    case 150: return "Le diffuseur n'autorise pas la lecture de ce match sur d'autres sites, ou il n'est pas disponible dans votre pays.";
    default: return "Lecture impossible pour le moment. Choisissez un autre match ou réessayez plus tard.";
  }
}

export function startLabel(iso: string | null): string {
  if (!iso) return "Horaire à confirmer";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Horaire à confirmer";
  return new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d);
}

export function matchName(s: Pick<TvStream, "home_name" | "away_name" | "title">): string {
  return s.home_name && s.away_name ? `${s.home_name} – ${s.away_name}` : s.title || "Diffusion";
}
