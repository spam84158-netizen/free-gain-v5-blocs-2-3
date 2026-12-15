import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import eagle from "@/assets/hero-fox.webp";

// Pages visibles sans compte : connexion, réinitialisation du mot de passe, conditions, FAQ.
const OPEN = ["/login", "/reset-password", "/terms", "/faq", "/privacy-policy"];
const LEAVE_MS = 460;

/** Page d'ouverture de session : scène animée aux couleurs de Free Gain, sans message d'attente. */
function GateScene({ leaving }: { leaving: boolean }) {
  return (
    <div className="fg-gate" data-leaving={leaving} role="status" aria-label="Ouverture de Free Gain">
      <span className="fg-gate-orb" aria-hidden="true" /><span className="fg-gate-orb" aria-hidden="true" /><span className="fg-gate-orb" aria-hidden="true" />
      <div className="fg-gate-grid" aria-hidden="true" />
      <div className="fg-gate-stage">
        <div className="fg-gate-emblem">
          <span className="fg-gate-ring" aria-hidden="true" /><span className="fg-gate-ring" aria-hidden="true" />
          <img src={eagle} alt="" width={140} height={140} fetchPriority="high" />
        </div>
        <div className="fg-gate-brand">FREE<span>GAIN</span></div>
        <p className="fg-gate-tag">Paris · Casino · Gains</p>
        <div className="fg-gate-steps" aria-hidden="true"><i /><i /><i /></div>
      </div>
    </div>
  );
}

/** Le site entier demande d'abord une connexion. Un visiteur non connecté est envoyé sur /login. */
export function LoginGate({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { session, ready } = useAuth();
  const nav = useNavigate();
  const open = OPEN.some((p) => path === p || path.startsWith(`${p}/`));
  const allowed = open || (ready && !!session);
  // La scène reste un court instant par-dessus l'application puis s'efface : pas de coupure nette.
  const shown = useRef(false);
  const [leaving, setLeaving] = useState(false);
  if (!allowed) shown.current = true;
  useEffect(() => {
    if (ready && !session && !open) void nav({ to: "/login", replace: true });
  }, [ready, session, open, nav]);
  useEffect(() => {
    if (!allowed || !shown.current) return;
    setLeaving(true);
    const t = setTimeout(() => { shown.current = false; setLeaving(false); }, LEAVE_MS);
    return () => clearTimeout(t);
  }, [allowed]);
  if (!allowed) return <GateScene leaving={false} />;
  return <>{leaving && <GateScene leaving />}<div className={shown.current ? "fg-app-enter" : undefined}>{children}</div></>;
}
