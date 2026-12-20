// Sons de Free Gain : uniquement de vrais fichiers MP3 courts (licence CC0) rangés dans public/sounds/.
// Aucun son n'est fabriqué par le navigateur : si un fichier n'est pas disponible, rien n'est joué.
export const SOUNDS = ["win", "lose", "cashout", "crash", "cash", "play", "click", "tick", "bonus", "correct", "wrong", "end", "notify"] as const;
export type SfxKind = (typeof SOUNDS)[number];
export const soundUrl = (kind: SfxKind) => `/sounds/${kind}.mp3`;

const KEY = "fg-sound";
const VOLUME_KEY = "fg-volume";
export const DEFAULT_VOLUME = 80;
/** Ramène n'importe quelle valeur à un volume entier entre 0 et 100. */
export const clampVolume = (v: unknown) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : DEFAULT_VOLUME; };
/** Volume choisi par le joueur (0 à 100 %), gardé sur l'appareil. */
export const getVolume = () => { try { const v = typeof window === "undefined" ? null : localStorage.getItem(VOLUME_KEY); return v === null ? DEFAULT_VOLUME : clampVolume(v); } catch { return DEFAULT_VOLUME; } };
export const soundOn = () => { try { return typeof window !== "undefined" && localStorage.getItem(KEY) !== "off" && getVolume() > 0; } catch { return true; } };

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
const buffers = new Map<SfxKind, AudioBuffer>();
const pending = new Map<SfxKind, Promise<AudioBuffer | null>>();
const playing = new Set<AudioBufferSourceNode>();
let stopEpoch = 0;

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };
/** Crée le lecteur audio (préfixe Safari compris). Renvoie null si le navigateur n'en a pas. */
function ensureCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (ctx && ctx.state !== "closed") return ctx;
  const Ctor = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
  if (!Ctor) return null;
  try { ctx = new Ctor(); master = null; buffers.clear(); pending.clear(); } catch { ctx = null; }
  return ctx;
}
function out(c: AudioContext): AudioNode {
  if (!master) { master = c.createGain(); master.gain.value = getVolume() / 100; master.connect(c.destination); }
  return master;
}
/** Vrai quand le navigateur laisse réellement sortir le son. */
export const audioRunning = () => ctx?.state === "running";

/** Télécharge et décode un fichier une seule fois ; il reste ensuite en mémoire. */
function load(kind: SfxKind): Promise<AudioBuffer | null> {
  const c = ensureCtx();
  if (!c) return Promise.resolve(null);
  const ready = buffers.get(kind);
  if (ready) return Promise.resolve(ready);
  let p = pending.get(kind);
  if (!p) {
    p = fetch(soundUrl(kind))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("son introuvable"))))
      .then((data) => c.decodeAudioData(data))
      .then((b) => { buffers.set(kind, b); return b; })
      .catch(() => { pending.delete(kind); return null; });
    pending.set(kind, p);
  }
  return p;
}
/** Charge tous les sons en mémoire (appelé au premier contact tactile) : plus aucun délai ensuite. */
export function preloadSounds() { SOUNDS.forEach((k) => void load(k)); }

/**
 * Les navigateurs mobiles bloquent le son tant que l'utilisateur n'a pas touché l'écran, et le remettent
 * en pause quand l'application passe en arrière-plan. On débloque et on précharge au premier geste.
 */
function unlockAudio() {
  const c = ensureCtx();
  if (!c) return;
  if (c.state !== "running") void c.resume().catch(() => { /* nouveau geste nécessaire */ });
  try {
    // Un échantillon muet joué pendant le geste : nécessaire pour Safari iPhone.
    const src = c.createBufferSource();
    src.buffer = c.createBuffer(1, 1, 22050);
    src.connect(c.destination);
    src.start(0);
  } catch { /* rien */ }
  preloadSounds();
}
if (typeof window !== "undefined") {
  const opts = { capture: true, passive: true } as const;
  (["pointerdown", "touchstart", "touchend", "mousedown", "keydown", "click"] as const).forEach((ev) => window.addEventListener(ev, unlockAudio, opts));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && ctx && ctx.state !== "running") void ctx.resume().catch(() => {}); });
}

export const setSoundOn = (on: boolean) => {
  try { localStorage.setItem(KEY, on ? "on" : "off"); if (on && getVolume() === 0) localStorage.setItem(VOLUME_KEY, String(DEFAULT_VOLUME)); } catch { /* stockage indisponible */ }
  if (master) master.gain.value = getVolume() / 100;
  if (on) unlockAudio();
};
/** Règle le volume général (0 à 100 %). 0 coupe le son ; toute autre valeur le réactive. */
export const setVolume = (value: number) => {
  const v = clampVolume(value);
  try { localStorage.setItem(VOLUME_KEY, String(v)); localStorage.setItem(KEY, v > 0 ? "on" : "off"); } catch { /* stockage indisponible */ }
  if (master) master.gain.value = v / 100;
};

/** Coupe tous les sons en cours (en quittant un jeu). */
export function stopAllSfx() {
  stopEpoch++;
  playing.forEach((s) => { try { s.stop(); } catch { /* déjà terminé */ } });
  playing.clear();
}

/** Un son chargé trop tard n'a plus de sens : au-delà de ce délai il n'est pas joué. */
const MAX_LATE_MS = 700;
export function sfx(kind: SfxKind) {
  if (typeof window === "undefined" || !soundOn()) return;
  const c = ensureCtx();
  if (!c) return;
  const asked = Date.now(), epoch = stopEpoch;
  const start = (b: AudioBuffer | null) => {
    if (!b || epoch !== stopEpoch || Date.now() - asked > MAX_LATE_MS || c.state !== "running") return;
    try {
      const src = c.createBufferSource();
      src.buffer = b;
      src.connect(out(c));
      src.onended = () => playing.delete(src);
      playing.add(src);
      src.start(0);
    } catch { /* lecture impossible : on ne joue rien */ }
  };
  const go = () => { const b = buffers.get(kind); if (b) start(b); else void load(kind).then(start); };
  if (c.state === "running") go();
  else void c.resume().then(go).catch(() => { /* en attente d'un geste */ });
}
