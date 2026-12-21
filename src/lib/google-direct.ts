// Connexion Google « directe » : Google affiche VOTRE domaine au lieu de xxxx.supabase.co.
// Active seulement si VITE_GOOGLE_CLIENT_ID est défini.
import { supabase } from "@/lib/supabase/client";

const CLIENT_ID = import.meta.env["VITE_GOOGLE_CLIENT_ID"] as string | undefined;
const KEY = "fg-google-oidc";
const random = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, "0")).join("");

export async function startGoogleDirect(): Promise<boolean> {
  if (!CLIENT_ID) return false;
  const nonce = random();
  const state = random();
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce));
  sessionStorage.setItem(KEY, JSON.stringify({ nonce, state }));
  const q = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: `${window.location.origin}/login`,
    response_type: "id_token",
    scope: "openid email profile",
    nonce: Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join(""),
    state,
    prompt: "select_account",
  });
  window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${q}`);
  return true;
}

/** Au retour de Google : ouvre la session Supabase. Renvoie un message en cas d'échec. */
export async function finishGoogleDirect(): Promise<string | null> {
  const p = new URLSearchParams(window.location.hash.slice(1));
  const token = p.get("id_token");
  if (!token) return null;
  window.history.replaceState(null, "", window.location.pathname);
  const saved = JSON.parse(sessionStorage.getItem(KEY) || "null") as { nonce: string; state: string } | null;
  sessionStorage.removeItem(KEY);
  if (!saved || saved.state !== p.get("state")) return "Session expirée, réessayez.";
  const { error } = await supabase.auth.signInWithIdToken({ provider: "google", token, nonce: saved.nonce });
  return error?.message ?? null;
}
