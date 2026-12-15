import { useEffect, type ReactNode } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { supabaseConfigured } from "@/lib/supabase/client";

// Pages visibles sans compte : connexion, réinitialisation du mot de passe, conditions, FAQ.
// /admin affiche son propre formulaire de connexion (voir routes/_authenticated/route.tsx).
const OPEN = ["/login", "/reset-password", "/terms", "/faq", "/privacy-policy", "/admin"];

/** Le site entier demande d'abord une connexion. Un visiteur non connecté est envoyé sur /login. */
export function LoginGate({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { session, ready } = useAuth();
  const nav = useNavigate();
  // Aperçu de démonstration sans base branchée : tout reste consultable sans compte.
  const open = !supabaseConfigured || OPEN.some((p) => path === p || path.startsWith(`${p}/`));
  useEffect(() => {
    if (ready && !session && !open) void nav({ to: "/login", replace: true });
  }, [ready, session, open, nav]);
  if (open || (ready && session)) return <>{children}</>;
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground" aria-busy="true">
      <div role="status" className="ink-card w-full max-w-xs space-y-3 p-6 text-center">
        <span aria-hidden="true" className="mx-auto flex size-12 items-center justify-center rounded-full border-2 border-edge bg-fg-yellow font-display text-lg font-extrabold text-ink">FG</span>
        <p className="eyebrow">Free Gain</p>
        <p className="text-sm font-semibold">Connexion en cours…</p>
      </div>
    </div>
  );
}
