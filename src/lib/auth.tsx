import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, supabaseConfigured } from "@/lib/supabase/client";

export type Profile = { id: string; display_name: string | null; avatar_url: string | null; email: string | null; status: string; welcome_bonus: boolean; withdraw_verification_required?: boolean };
export type Kyc = "none" | "pending" | "approved" | "rejected";
type Ctx = {
  session: Session | null; ready: boolean; profile: Profile | null; isAdmin: boolean; kyc: Kyc;
  welcome: number; dismissWelcome: () => void; refresh: () => Promise<void>;
};
const C = createContext<Ctx | null>(null);

/**
 * État du compte (profil, rôle, identité). Les crédits validés (dépôts, bonus, remboursements) sont
 * désormais reçus par le portefeuille serveur (store.tsx), qui prévient ici via l'événement "fg:credits".
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [kyc, setKyc] = useState<Kyc>("none");
  const [welcome, setWelcome] = useState(0);
  const sessionRef = useRef<Session | null>(null);
  sessionRef.current = session;

  const load = useCallback(async (s: Session | null) => {
    if (!s) { setProfile(null); setIsAdmin(false); setKyc("none"); return; }
    const uid = s.user.id;
    const [p, r, k] = await Promise.all([
      supabase.from("profiles").select("id, display_name, avatar_url, email, status, welcome_bonus, withdraw_verification_required").eq("id", uid).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", uid),
      supabase.from("kyc_requests").select("status").eq("user_id", uid).order("created_at", { ascending: false }).limit(1),
    ]);
    setProfile((p.data as Profile | null) ?? null);
    setIsAdmin(!!r.data?.some((x) => x.role === "admin"));
    setKyc(((k.data?.[0]?.status as Kyc | undefined) ?? "none"));
  }, []);

  useEffect(() => {
    // Aperçu sans base : pas de compte, le site reste consultable.
    if (!supabaseConfigured) { setReady(true); return; }
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") setTimeout(() => void load(s), 0);
    });
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); void load(data.session); });
    return () => sub.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Bonus de bienvenue : message affiché quand le crédit arrive.
  useEffect(() => {
    const on = (e: Event) => {
      const list = ((e as CustomEvent).detail ?? []) as { kind: string; amount: number }[];
      const w = list.find((c) => c.kind === "welcome");
      if (w) setWelcome(w.amount);
      void load(sessionRef.current);
    };
    window.addEventListener("fg:credits", on);
    return () => window.removeEventListener("fg:credits", on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pick up admin decisions (profil, identité) while the app is open.
  useEffect(() => {
    if (!session) return;
    const t = setInterval(() => void load(session), 45_000);
    return () => clearInterval(t);
  }, [session, load]);

  return <C.Provider value={{ session, ready, profile, isAdmin, kyc, welcome, dismissWelcome: () => setWelcome(0), refresh: () => load(session) }}>{children}</C.Provider>;
}
export const useAuth = () => { const c = useContext(C); if (!c) throw new Error("AuthProvider missing"); return c; };
