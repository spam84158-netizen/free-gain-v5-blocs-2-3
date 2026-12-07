import { useEffect, type ReactNode } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";

const OPEN = [
  "/login",
  "/reset-password",
  "/terms",
  "/faq",
  "/privacy-policy",
];

export function LoginGate({ children }: { children: ReactNode }) {
  const path = useRouterState({
    select: (s) => s.location.pathname
  });

  const { session, ready } = useAuth();
  const nav = useNavigate();

  const open = OPEN.some(
    (p) => path === p || path.startsWith(`${p}/`)
  );

  useEffect(() => {
    if (ready && !session && !open) {
      void nav({ to: "/login", replace: true });
    }
  }, [ready, session, open, nav]);

  if (open || (ready && session)) return <>{children}</>;

  return <div className="min-h-screen bg-background" aria-busy="true" />;
}
