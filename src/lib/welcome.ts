// Page de bienvenue d'un compte tout neuf : affichée une seule fois par compte, juste après l'inscription.
import { useSyncExternalStore } from "react";
import type { Session } from "@supabase/supabase-js";

const KEY = (uid: string) => `fg-welcomed-${uid}`;
/** Un compte est « tout neuf » pendant 20 minutes après sa création. Passé ce délai, plus de page de bienvenue. */
const NEW_FOR_MS = 20 * 60 * 1000;

export function isNewAccount(session: Session | null | undefined): boolean {
  if (!session) return false;
  const created = Date.parse(session.user.created_at ?? "");
  if (!Number.isFinite(created) || Date.now() - created > NEW_FOR_MS) return false;
  try { return localStorage.getItem(KEY(session.user.id)) === null; } catch { return false; }
}

export function markWelcomed(uid: string) {
  try { localStorage.setItem(KEY(uid), "1"); } catch { /* ignore */ }
}

/** Prénom à afficher : le nom du profil, sinon celui du compte Google/GitHub ; jamais une adresse e-mail. */
export function friendlyName(...candidates: (string | null | undefined)[]): string {
  for (const c of candidates) {
    const t = (c ?? "").trim();
    if (!t || t.includes("@")) continue;
    const first = t.split(/\s+/)[0]!.replace(/[^\p{L}\p{N}'’-]/gu, "");
    if (first.length >= 2) return first.charAt(0).toUpperCase() + first.slice(1);
  }
  return "cher joueur";
}

/** Demande à l'écran « Bon retour » (avec la musique) de s'afficher tout de suite. */
export const SHOW_INTRO_EVENT = "fg:show-intro";

// La page de bienvenue attend la fin des étapes d'ouverture du compte (conditions, naissance, nom).
type Identity = { uid: string; name: string | null };
let identity: Identity | null = null;
const listeners = new Set<() => void>();
export function setIdentityDone(uid: string, name: string | null = null) {
  if (identity?.uid === uid && identity.name === name) return;
  identity = { uid, name };
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useIdentityDone = () => useSyncExternalStore(subscribe, () => identity, () => null);
