import { useEffect, useState, type ReactNode } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { supabaseConfigured } from "@/lib/supabase/client";
import { SHOW_INTRO_EVENT } from "@/lib/welcome";
import { Onboarding } from "./Onboarding";
import { XmasScene } from "./XmasScene";
import { Logo } from "./Logo";
import { CookieConsent } from "./CookieConsent";
import { readCookieChoice, type CookieChoice } from "@/lib/cookie-consent";

// Pages visibles sans compte : connexion, réinitialisation du mot de passe, conditions, FAQ.
// /admin affiche son propre formulaire de connexion (voir routes/_authenticated/route.tsx).
// Pages lisibles AVANT d'avoir répondu à la demande de cookies (le visiteur peut vouloir lire avant d'accepter).
const READABLE = ["/privacy-policy", "/terms", "/faq"];
const OPEN = ["/login", "/reset-password", "/terms", "/faq", "/privacy-policy", "/admin"];

/** Le site entier demande d'abord une connexion. Un visiteur non connecté est envoyé sur /login. */
export function LoginGate({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { session, ready } = useAuth();
  const nav = useNavigate();
  // Première visite : la demande de cookies passe avant la connexion. « undefined » = pas encore lu (rendu serveur).
  const [cookie, setCookie] = useState<CookieChoice | null | undefined>(undefined);
  useEffect(() => { setCookie(readCookieChoice()); }, []);
  // Aperçu de démonstration sans base branchée : tout reste consultable sans compte.
  const open = !supabaseConfigured || OPEN.some((p) => path === p || path.startsWith(`${p}/`));
  useEffect(() => {
    if (ready && !session && !open) void nav({ to: "/login", replace: true });
  }, [ready, session, open, nav]);
  const connecting = !(open || (ready && session));
  // Pendant la connexion : plus de « Connexion en cours… », c'est l'écran d'intro (10 s, avec la musique) qui s'affiche par-dessus.
  useEffect(() => {
    if (!connecting) return;
    const t = window.setTimeout(() => window.dispatchEvent(new Event(SHOW_INTRO_EVENT)), 60);
    return () => window.clearTimeout(t);
  }, [connecting]);
  const mustAsk = cookie === null && supabaseConfigured && !READABLE.some((p) => path === p || path.startsWith(`${p}/`));
  if (mustAsk) return <>{!connecting && children}<CookieConsent onDone={setCookie} /></>;
  if (!connecting) return <><XmasScene />{session && !open ? <Onboarding key={session.user.id} userId={session.user.id}>{children}</Onboarding> : children}</>;
  return (
    <div className="flex min-h-screen items-center justify-center bg-background" aria-busy="true">
      <span className="animate-pulse opacity-60"><Logo size={56} /></span>
    </div>
  );
}
