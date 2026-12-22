// Règles pures de la page de connexion : mot de passe proposé, code reçu par e-mail, messages d'erreur.

/** Longueur du code Supabase : réglable dans le tableau de bord (6 à 10 chiffres). On accepte toutes ces longueurs. */
export const OTP_MIN = 6;
export const OTP_MAX = 10;
export const cleanOtp = (v: string) => v.replace(/\D/g, "").slice(0, OTP_MAX);

/** Délai minimum entre deux envois d'e-mail (limite par défaut de Supabase). */
export const RESEND_WAIT_S = 60;

const SETS = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnpqrstuvwxyz", "23456789", "!@#$%*?-_"];

function randomBelow(n: number): number {
  const limit = Math.floor(0x100000000 / n) * n;
  const a = new Uint32Array(1);
  do crypto.getRandomValues(a); while (a[0]! >= limit);
  return a[0]! % n;
}

/** Mot de passe fort : au moins une majuscule, une minuscule, un chiffre et un signe ; sans caractères qui se confondent. */
export function suggestPassword(length = 14): string {
  const all = SETS.join("");
  const out = SETS.map((s) => s[randomBelow(s.length)]!);
  while (out.length < length) out.push(all[randomBelow(all.length)]!);
  for (let i = out.length - 1; i > 0; i--) { const j = randomBelow(i + 1); [out[i], out[j]] = [out[j]!, out[i]!]; }
  return out.join("");
}

type AuthErr = { code?: string; message?: string; status?: number };

/** Message en français pour une erreur Supabase Auth. */
export function authMessage(e: AuthErr): string {
  const code = e.code ?? "";
  const msg = e.message ?? "";
  if (code === "over_email_send_rate_limit" || /security purposes|email rate limit/i.test(msg)) return "Trop d'e-mails demandés. Attendez une minute puis réessayez.";
  if (code === "over_request_rate_limit" || e.status === 429) return "Trop de tentatives. Patientez quelques minutes.";
  if (/error sending/i.test(msg)) return "L'e-mail n'a pas pu être envoyé par notre serveur d'envoi. Réessayez dans quelques minutes ou contactez l'assistance.";
  if (code === "user_already_exists" || /already registered/i.test(msg)) return EXISTS_MESSAGE;
  if (code === "weak_password" || /password should/i.test(msg)) return "Mot de passe trop faible. Utilisez celui que nous proposons.";
  if (/invalid login/i.test(msg)) return "Email ou mot de passe incorrect.";
  if (/failed to fetch|network/i.test(msg)) return "Pas de connexion internet. Réessayez.";
  return msg || "Une erreur est survenue. Réessayez.";
}

export const EXISTS_MESSAGE = "Un compte existe déjà avec cet email : aucun code n'est envoyé. Connectez-vous, utilisez Google, ou « Mot de passe oublié ? ».";

/** Supabase répond la même erreur pour un code faux, remplacé ou expiré : on précise seulement ce qu'on sait. */
export function otpMessage(e: AuthErr, sentAt: number, now = Date.now()): string {
  if (e.code === "otp_expired" || /expired|invalid/i.test(e.message ?? "")) {
    if (sentAt && now - sentAt > 3600_000) return "Ce code a expiré. Touchez « Renvoyer le code ».";
    return "Code refusé : mal saisi, déjà utilisé, ou remplacé par un code plus récent. Saisissez le dernier reçu ou demandez-en un nouveau.";
  }
  return authMessage(e);
}

// --- Inscription en cours : survit à la fermeture de l'application pendant qu'on lit l'e-mail (jamais le mot de passe). ---
const PENDING = "fg-pending-email";
export type PendingEmail = { email: string; sentAt: number };
export function readPending(now = Date.now()): PendingEmail | null {
  try {
    const p = JSON.parse(localStorage.getItem(PENDING) ?? "null") as PendingEmail | null;
    return p && typeof p.email === "string" && now - p.sentAt < 24 * 3600_000 ? p : null;
  } catch { return null; }
}
export function savePending(p: PendingEmail | null) {
  try { if (p) localStorage.setItem(PENDING, JSON.stringify(p)); else localStorage.removeItem(PENDING); } catch { /* ignore */ }
}
