// Lovable Cloud Auth — wrappé pour fonctionner aussi hors de lovable.app.
// Sur un déploiement externe, lovable.auth.signInWithOAuth renvoie une erreur
// et login.tsx bascule sur Supabase OAuth natif.

import { supabase } from "../supabase/client";

type SignInOptions = {
  redirect_uri?: string;
  extraParams?: Record<string, string>;
};

type OAuthResult =
  | { redirected: true; error?: never }
  | { redirected?: false; tokens: { access_token: string; refresh_token: string }; error?: never }
  | { redirected?: false; tokens?: never; error: Error };

async function lovableSignIn(provider: string, opts?: SignInOptions): Promise<OAuthResult> {
  // Tenter Lovable Cloud Auth si le package est disponible
  try {
    const mod = await import("@lovable.dev/cloud-auth-js") as {
      createLovableAuth: () => {
        signInWithOAuth: (p: string, o?: SignInOptions) => Promise<OAuthResult>;
      };
    };
    const auth = mod.createLovableAuth();
    const result = await auth.signInWithOAuth(provider, opts);

    if (result.redirected) return result;
    if (result.error) return result;
    if (result.tokens) {
      try {
        await supabase.auth.setSession(result.tokens as Parameters<typeof supabase.auth.setSession>[0]);
      } catch (e) {
        return { error: e instanceof Error ? e : new Error(String(e)) };
      }
    }
    return result;
  } catch {
    // Package Lovable absent (déploiement externe) → signal d'erreur
    // login.tsx intercepte cette erreur et bascule sur Supabase OAuth natif
    return { error: new Error("lovable_unavailable") };
  }
}

export const lovable = {
  auth: {
    signInWithOAuth: lovableSignIn,
  },
};
