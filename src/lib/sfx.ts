// Game sound effects, synthesised with the Web Audio API (no audio files to load).
// Extended for Aviator: separate sounds for flight, cashout, crash, win.
type Kind = "play" | "win" | "lose" | "tick" | "cash" | "fly" | "cashout" | "crash_boom" | "quiz_correct" | "quiz_wrong" | "quiz_tick";
let ctx: AudioContext | null = null;
// Toutes les sorties passent par un seul gain principal : on peut tout couper d'un coup en quittant un jeu.
let master: GainNode | null = null;
let limiter: DynamicsCompressorNode | null = null;
/** Volume général : les haut-parleurs de téléphone restituent mal les sons faibles ou graves. */
const MASTER_GAIN = 2.4;
const out = (): AudioNode => {
  if (!master) {
    // Limiteur partagé : permet un volume plus fort sans saturation.
    if (!limiter) { limiter = ctx!.createDynamicsCompressor(); limiter.threshold.value = -10; limiter.ratio.value = 12; limiter.attack.value = 0.003; limiter.release.value = 0.15; limiter.connect(ctx!.destination); }
    master = ctx!.createGain(); master.gain.value = MASTER_GAIN; master.connect(limiter);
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
  whenRunning(() => { try {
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
