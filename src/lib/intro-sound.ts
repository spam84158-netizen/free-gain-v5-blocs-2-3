// Musique de l'écran « Bon retour » : un morceau différent à chaque ouverture, pris dans public/sounds/intro/.
// Les fichiers sont ajoutés par le propriétaire (voir public/sounds/intro/COMMENT-NOMMER-LES-SONS.md).
// Aucun fichier présent = aucun son, l'écran fonctionne quand même.
import { getVolume, soundOn } from "./sfx";

/** Les 3 morceaux : intro-1.mp3, intro-2.mp3, intro-3.mp3. Un ancien fichier intro-4 … intro-12 resté dans le dépôt n'est JAMAIS joué. */
export const INTRO_SOUND_COUNT = 3;
export const introSoundUrl = (n: number) => `/sounds/intro/intro-${n}.mp3`;
const LAST_KEY = "fg-intro-last";

let available: Promise<number[]> | null = null;
/** Numéros des fichiers réellement présents (vérifiés une seule fois par ouverture de l'application). */
function findAvailable(): Promise<number[]> {
  if (!available) {
    available = Promise.all(Array.from({ length: INTRO_SOUND_COUNT }, (_, i) => i + 1).map(async (n) => {
      try {
        const r = await fetch(introSoundUrl(n), { method: "HEAD", cache: "no-store" });
        return r.ok && (r.headers.get("content-type") ?? "").toLowerCase().startsWith("audio") ? n : 0;
      } catch { return 0; }
    })).then((l) => l.filter(Boolean));
  }
  return available;
}

/** Choisit un morceau différent du dernier joué (au hasard parmi les autres). */
export async function pickIntroSound(): Promise<number | null> {
  const list = await findAvailable();
  if (!list.length) return null;
  let last = 0;
  try { last = Number(localStorage.getItem(LAST_KEY) ?? 0); } catch { /* rien */ }
  const pool = list.length > 1 ? list.filter((n) => n !== last) : list;
  const n = pool[Math.floor(Math.random() * pool.length)]!;
  try { localStorage.setItem(LAST_KEY, String(n)); } catch { /* rien */ }
  return n;
}

export type IntroPlayer = {
  /** true si le navigateur a bloqué la lecture automatique (il faut un toucher de l'écran). */
  blocked: () => boolean;
  /** Relance la lecture (à appeler dans un geste du joueur). */
  retry: () => void;
  /** Baisse le volume puis coupe. */
  stop: (fadeMs?: number) => void;
};

/** Lance le morceau choisi au volume réglé par le joueur ; respecte « son coupé ». */
export async function startIntroSound(): Promise<IntroPlayer> {
  const idle: IntroPlayer = { blocked: () => false, retry: () => {}, stop: () => {} };
  if (typeof window === "undefined" || !soundOn()) return idle;
  const n = await pickIntroSound();
  if (!n) return idle;
  const audio = new Audio(introSoundUrl(n));
  audio.preload = "auto";
  const vol = getVolume() / 100;
  audio.volume = vol;
  let isBlocked = false;
  let stopped = false;
  const play = () => audio.play().then(() => { isBlocked = false; }).catch(() => { isBlocked = true; });
  await play();
  let fade: ReturnType<typeof setInterval> | undefined;
  return {
    blocked: () => isBlocked,
    retry: () => { if (!stopped && isBlocked) void play(); },
    stop: (fadeMs = 500) => {
      if (stopped) return;
      stopped = true;
      if (audio.paused) return;
      const steps = Math.max(1, Math.round(fadeMs / 50));
      let i = 0;
      fade = setInterval(() => {
        i++;
        audio.volume = Math.max(0, vol * (1 - i / steps));
        if (i >= steps) { clearInterval(fade); audio.pause(); audio.src = ""; }
      }, 50);
    },
  };
}
