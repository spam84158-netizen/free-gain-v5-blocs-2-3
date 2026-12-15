// Sons de Free Gain : de vrais fichiers audio (public/sounds, packs Kenney CC0) joués par Web Audio.
// Tant qu'un fichier n'est pas encore chargé (ou si le réseau le refuse), l'ancien son synthétisé prend le relais.
export type SfxKind = "play" | "win" | "lose" | "tick" | "cash" | "fly" | "cashout" | "crash_boom" | "quiz_correct" | "quiz_wrong" | "quiz_tick" | "click" | "end" | "notify";
type Kind = SfxKind;
type FileId = "win" | "lose" | "cashout" | "crash" | "click" | "tick" | "end" | "notify";
const FILES: FileId[] = ["win", "lose", "cashout", "crash", "click", "tick", "end", "notify"];
/** Événement de jeu → fichier, volume relatif et vitesse de lecture. */
const SAMPLE: Partial<Record<Kind, { file: FileId; gain: number; rate?: number }>> = {
  play: { file: "click", gain: 0.9 },
  click: { file: "click", gain: 0.8 },
  tick: { file: "tick", gain: 0.55 },
  quiz_tick: { file: "tick", gain: 0.8, rate: 1.25 },
  cash: { file: "cashout", gain: 0.85 },
  cashout: { file: "cashout", gain: 1 },
  win: { file: "win", gain: 1 },
  quiz_correct: { file: "cashout", gain: 0.9, rate: 1.12 },
  lose: { file: "lose", gain: 0.9 },
  quiz_wrong: { file: "lose", gain: 0.8, rate: 1.3 },
  crash_boom: { file: "crash", gain: 1 },
  end: { file: "end", gain: 0.9 },
  notify: { file: "notify", gain: 0.9 },
};
const buffers = new Map<FileId, AudioBuffer>();
let loading = false;
/** Charge les fichiers une seule fois, après le premier geste (le moteur audio existe alors). */
function preload() {
  if (loading || !ctx || typeof fetch === "undefined") return;
  loading = true;
  const c = ctx;
  FILES.forEach((id) => {
    void fetch(`/sounds/${id}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((raw) => new Promise<AudioBuffer>((res, rej) => { void c.decodeAudioData(raw, res, rej); }))
      .then((buf) => { buffers.set(id, buf); })
      .catch(() => { /* le son synthétisé reste utilisé pour ce fichier */ });
  });
}
function playSample(kind: Kind): boolean {
  const m = SAMPLE[kind];
  const buf = m && buffers.get(m.file);
  if (!ctx || !m || !buf) return false;
  const src = ctx.createBufferSource(); const g = ctx.createGain();
  src.buffer = buf; src.playbackRate.value = m.rate ?? 1; g.gain.value = m.gain * SAMPLE_GAIN;
  src.connect(g).connect(out()); src.start();
  return true;
}
let ctx: AudioContext | null = null;
// Toutes les sorties passent par un seul gain principal : on peut tout couper d'un coup en quittant un jeu.
let master: GainNode | null = null;
let limiter: DynamicsCompressorNode | null = null;
/** Volume général des sons synthétisés : les haut-parleurs de téléphone restituent mal les sons faibles ou graves. */
const MASTER_GAIN = 2.4;
/** Les fichiers sont déjà normalisés : on compense le gain principal pour qu'ils ne saturent pas. */
const SAMPLE_GAIN = 0.42;
const VOL_KEY = "fg-volume";
const DEFAULT_VOLUME = 80;
/** Volume choisi par le joueur, de 0 à 100 (enregistré sur l'appareil). */
export const getVolume = () => {
  try { const v = Number(localStorage.getItem(VOL_KEY) ?? DEFAULT_VOLUME); return Number.isFinite(v) ? Math.min(100, Math.max(0, Math.round(v))) : DEFAULT_VOLUME; } catch { return DEFAULT_VOLUME; }
};
export const setVolume = (v: number) => {
  const n = Math.min(100, Math.max(0, Math.round(v)));
  try { localStorage.setItem(VOL_KEY, String(n)); } catch { /* stockage indisponible */ }
  if (master && ctx) master.gain.setTargetAtTime(MASTER_GAIN * (n / 100), ctx.currentTime, 0.02);
};
const out = (): AudioNode => {
  if (!master) {
    // Limiteur partagé : permet un volume plus fort sans saturation.
    if (!limiter) { limiter = ctx!.createDynamicsCompressor(); limiter.threshold.value = -10; limiter.ratio.value = 12; limiter.attack.value = 0.003; limiter.release.value = 0.15; limiter.connect(ctx!.destination); }
    master = ctx!.createGain(); master.gain.value = MASTER_GAIN * (getVolume() / 100); master.connect(limiter);
  }
  return master;
};
const loops = new Set<() => void>();
/** Coupe tous les sons en cours ou programmés (boucle de vol comprise). */
export function stopAllSfx() {
  loops.forEach((stop) => stop());
  loops.clear();
  try { master?.disconnect(); } catch { /* déjà coupé */ }
  master = null;
}

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };
/** Crée le moteur audio (préfixe Safari compris). Renvoie null si le navigateur n'en a pas. */
function ensureCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (ctx && ctx.state !== "closed") return ctx;
  const Ctor = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
  if (!Ctor) return null;
  try { ctx = new Ctor(); master = null; limiter = null; } catch { ctx = null; }
  return ctx;
}
/** Vrai quand le navigateur laisse réellement sortir le son. */
export const audioRunning = () => ctx?.state === "running";

/**
 * Les navigateurs mobiles (Chrome Android, Safari iPhone) bloquent le son tant que l'utilisateur
 * n'a pas touché l'écran, et le remettent en pause quand l'application passe en arrière-plan.
 * On débloque donc au premier geste, puis à chaque retour sur l'application.
 */
function unlockAudio() {
  const c = ensureCtx();
  if (!c) return;
  if (c.state !== "running") void c.resume().catch(() => { /* nouveau geste nécessaire */ });
  preload();
  try {
    // Un échantillon muet joué pendant le geste : nécessaire pour Safari iPhone.
    const src = c.createBufferSource();
    src.buffer = c.createBuffer(1, 1, 22050);
    src.connect(c.destination);
    src.start(0);
  } catch { /* rien */ }
}
if (typeof window !== "undefined") {
  const opts = { capture: true, passive: true } as const;
  (["pointerdown", "touchend", "mousedown", "keydown", "click"] as const).forEach((ev) => window.addEventListener(ev, unlockAudio, opts));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && ctx && ctx.state !== "running") void ctx.resume().catch(() => {}); });
}
/** Lance `play` dès que le son peut sortir (tout de suite si déjà débloqué). */
function whenRunning(play: () => void) {
  const c = ensureCtx();
  if (!c) return;
  if (c.state === "running") { play(); return; }
  void c.resume().then(() => { if (c.state === "running") play(); }).catch(() => { /* en attente d'un geste */ });
}
const KEY = "fg-sound";
export const soundOn = () => { try { return typeof window !== "undefined" && localStorage.getItem(KEY) !== "off"; } catch { return true; } };
export const setSoundOn = (on: boolean) => { try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* stockage indisponible */ } if (on) unlockAudio(); };

function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", gain = 0.18, slideTo?: number) {
  if (!ctx) return;
  const o = ctx.createOscillator(); const g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, ctx.currentTime + start);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + start + dur);
  g.gain.setValueAtTime(0.0001, ctx.currentTime + start);
  g.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + start + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
  o.connect(g).connect(out()); o.start(ctx.currentTime + start); o.stop(ctx.currentTime + start + dur + 0.05);
}

/** Noise burst for crash / explosion effect */
function noise(start: number, dur: number, gain = 0.08) {
  if (!ctx) return;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1);
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter(); filter.type = "bandpass"; filter.frequency.value = 220; filter.Q.value = 0.5;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, ctx.currentTime + start);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
  src.buffer = buffer;
  src.connect(filter).connect(g).connect(out());
  src.start(ctx.currentTime + start); src.stop(ctx.currentTime + start + dur + 0.05);
}

export function sfx(kind: Kind) {
  if (typeof window === "undefined" || !soundOn()) return;
  if (getVolume() === 0) return;
  whenRunning(() => { try {
    preload();
    if (playSample(kind)) return;
    switch (kind) {
      // Bet placed / game start
      case "play":
        tone(220, 0, 0.12, "triangle", 0.16, 440);
        tone(660, 0.08, 0.1, "sine", 0.1);
        break;

      // Quiet tick during countdown
      case "tick":
        tone(1200, 0, 0.04, "square", 0.05);
        break;

      // Generic cashout chirp
      case "cash":
        tone(988, 0, 0.08, "square", 0.08);
        tone(1319, 0.07, 0.18, "square", 0.08);
        break;

      // Generic win fanfare
      case "win":
        [523, 659, 784, 1047].forEach((f, i) => {
          tone(f, i * 0.09, 0.22, "triangle", 0.18);
          tone(f * 2, i * 0.09 + 0.02, 0.12, "sine", 0.05);
        });
        break;

      // Generic loss
      case "lose":
        tone(392, 0, 0.22, "sawtooth", 0.1, 330);
        tone(294, 0.2, 0.45, "sawtooth", 0.1, 150);
        break;

      // Aviator: continuous engine/propeller hum during flight
      // (call once at takeoff; loop handled by Crash component)
      case "fly":
        tone(80, 0, 0.3, "sawtooth", 0.06, 85);
        tone(160, 0, 0.3, "square", 0.03, 170);
        tone(240, 0.05, 0.25, "sine", 0.02, 250);
        break;

      // Aviator: cashout — ascending arpeggio + coin spin
      case "cashout":
        [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.18, "triangle", 0.14));
        tone(2093, 0.3, 0.1, "sine", 0.08);
        tone(2637, 0.38, 0.08, "sine", 0.06);
        break;

      // Aviator: plane crashes — descending + noise explosion
      case "crash_boom":
        tone(440, 0, 0.08, "sawtooth", 0.12, 55);
        tone(220, 0.06, 0.4, "sawtooth", 0.1, 40);
        noise(0, 0.5, 0.12);
        tone(55, 0.08, 0.6, "sine", 0.08, 20);
        break;

      // Quiz correct
      case "quiz_correct":
        tone(523, 0, 0.1, "triangle", 0.14);
        tone(784, 0.09, 0.16, "triangle", 0.14);
        tone(1047, 0.18, 0.22, "triangle", 0.12);
        break;

      // Quiz wrong
      case "quiz_wrong":
        tone(220, 0, 0.18, "sawtooth", 0.1, 180);
        tone(185, 0.16, 0.3, "sawtooth", 0.08, 120);
        break;

      // Quiz countdown tick (urgent)
      case "quiz_tick":
        tone(880, 0, 0.05, "square", 0.06);
        break;

      case "click":
        tone(900, 0, 0.04, "square", 0.05);
        break;
      case "end":
        tone(440, 0, 0.18, "sine", 0.12, 330);
        break;
      case "notify":
        tone(784, 0, 0.1, "triangle", 0.12);
        tone(1175, 0.09, 0.16, "triangle", 0.12);
        break;
    }
  } catch { /* audio unavailable */ } });
}

/** Aviator flight oscillator — returns a stop function */
export function startFlyLoop(): () => void {
  if (typeof window === "undefined" || !soundOn()) return () => {};
  let stopped = false;
  let halt = () => {};
  const stop = () => { stopped = true; loops.delete(stop); halt(); };
  loops.add(stop);
  whenRunning(() => {
    if (stopped || !ctx) return;
    try {
      const c = ctx;
      const o1 = c.createOscillator(); const o2 = c.createOscillator(); const o3 = c.createOscillator();
      const g = c.createGain();
      // 78 Hz seul est inaudible sur un haut-parleur de téléphone : on ajoute des harmoniques.
      o1.type = "sawtooth"; o1.frequency.value = 78;
      o2.type = "square"; o2.frequency.value = 156;
      o3.type = "triangle"; o3.frequency.value = 312;
      g.gain.value = 0.045;
      o1.connect(g); o2.connect(g); o3.connect(g); g.connect(out());
      o1.start(); o2.start(); o3.start();
      halt = () => { try { g.gain.setValueAtTime(g.gain.value, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.3); setTimeout(() => { try { o1.stop(); o2.stop(); o3.stop(); } catch { /* déjà arrêté */ } }, 350); } catch { /* rien */ } };
    } catch { /* audio indisponible */ }
  });
  return stop;
}
