// Guide vocal de la page de connexion : lit les consignes à voix haute, toujours en français.
// Aucune clé, aucun serveur : c'est la synthèse vocale du navigateur (speechSynthesis).
// Les navigateurs mobiles n'autorisent la voix qu'après un geste de l'utilisateur : le premier toucher la débloque.
// Android, iPhone et autres : la langue demandée est toujours le français (fr-FR). Si l'appareil déclare des voix et qu'aucune n'est
// française, le guide ne parle pas (jamais de français lu avec une voix étrangère) : la bulle écrite reste.

const KEY = "fg-guide-voice";

const hasSpeech = () => typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";

/** La voix est activée par défaut ; le joueur peut la couper (choix gardé sur l'appareil). */
export const voiceWanted = () => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } };
export const setVoiceWanted = (on: boolean) => {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* ignore */ }
  if (!on) stopSpeaking();
};
export const voiceAvailable = () => hasSpeech();

const isFrench = (v: SpeechSynthesisVoice) => /^fr([-_]|$)/i.test(v.lang) || /fran[cç]ais|french/i.test(v.name);

/** Les voix arrivent parfois en retard (Chrome, Android) : on les attend un instant. */
function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  const synth = window.speechSynthesis;
  const now = synth.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    let done = false;
    const finish = () => { if (done) return; done = true; synth.removeEventListener?.("voiceschanged", finish); resolve(synth.getVoices()); };
    synth.addEventListener?.("voiceschanged", finish);
    window.setTimeout(finish, 1500);
  });
}

/** Meilleure voix française : fr-FR de qualité d'abord, puis fr-FR, puis tout autre français (fr-CA, fr-BE, fr-CH).
 *  `listed` = nombre de voix que l'appareil déclare. Sur certains Android la liste reste vide alors que le français fonctionne
 *  quand on demande la langue fr-FR : dans ce cas on parle quand même, en imposant la langue. */
async function frenchVoice(): Promise<{ voice: SpeechSynthesisVoice | null; listed: number }> {
  if (!hasSpeech()) return { voice: null, listed: 0 };
  const all = await loadVoices();
  const fr = all.filter(isFrench);
  const good = /google|amelie|am[ée]lie|thomas|audrey|marie|hortense|denise|henri|julie|paul|natural|neural/i;
  const voice = fr.find((v) => /^fr[-_]FR$/i.test(v.lang) && good.test(v.name)) ?? fr.find((v) => /^fr[-_]FR$/i.test(v.lang)) ?? fr[0] ?? null;
  return { voice, listed: all.length };
}

/** Faux seulement si l'appareil déclare des voix et qu'aucune n'est française. */
export async function hasFrenchVoice(): Promise<boolean> { const { voice, listed } = await frenchVoice(); return voice !== null || listed === 0; }

let epoch = 0;
/** Lit un texte à voix haute en français. Remplace la phrase en cours. La promesse se termine avec la phrase. */
export async function speak(text: string, onBoundary?: (speaking: boolean) => void): Promise<void> {
  if (!hasSpeech() || !voiceWanted() || !text.trim()) return;
  const synth = window.speechSynthesis;
  const mine = ++epoch;
  try { synth.cancel(); } catch { /* ignore */ }
  // iPhone : une phrase lancée juste après cancel() est parfois avalée, on laisse respirer le lecteur.
  await new Promise<void>((r) => window.setTimeout(r, 70));
  if (mine !== epoch) return;
  const { voice, listed } = await frenchVoice();
  if (mine !== epoch) return;
  if (!voice && listed > 0) return; // l'appareil a des voix mais aucune française : on reste muet
  await new Promise<void>((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    u.lang = voice ? voice.lang.replace("_", "-") : "fr-FR"; // Android écrit « fr_FR » ; la langue est toujours le français
    u.rate = 0.96;
    u.pitch = 1.05;
    const end = () => { if (mine === epoch) onBoundary?.(false); resolve(); };
    u.onstart = () => { if (mine === epoch) onBoundary?.(true); };
    u.onend = end;
    u.onerror = end;
    try { synth.speak(u); } catch { end(); }
  });
}

export function stopSpeaking() {
  epoch++;
  if (hasSpeech()) { try { window.speechSynthesis.cancel(); } catch { /* ignore */ } }
}
