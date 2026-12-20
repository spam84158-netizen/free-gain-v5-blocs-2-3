import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, supabaseConfigured } from "@/lib/supabase/client";
import { clearSessionBackup, readSessionBackup, readSessionBackups, saveSessionBackup } from "@/lib/session-backup";
import { MAX_DEVICE_ACCOUNTS, registerDeviceAccount } from "@/lib/device-accounts";
import { toast } from "sonner";

export type Profile = { id: string; display_name: string | null; avatar_url: string | null; email: string | null; status: string; welcome_bonus: boolean; withdraw_verification_required?: boolean };
export type Kyc = "none" | "pending" | "approved" | "rejected";
type Ctx = {
  session: Session | null; ready: boolean; profile: Profile | null; isAdmin: boolean; kyc: Kyc;
  welcome: number; dismissWelcome: () => void; refresh: () => Promise<void>;
  /** Vrai dès que le profil a été lu au moins une fois (ou qu'il n'y a pas de session) : sert à ne jamais montrer le site à un compte banni. */
  profileChecked: boolean;
};
const C = createContext<Ctx | null>(null);

/** Vrai seulement si le serveur a vraiment refusé le jeton (et pas une panne de réseau). */
function isRejection(err: unknown): boolean {
  const e = err as { name?: string; status?: number; message?: string } | null;
  if (!e) return false;
  if (e.name === "AuthRetryableFetchError") return false;
  if (typeof e.status === "number" && e.status >= 500) return false;
  return e.status === 400 || e.status === 401 || e.status === 403 || e.status === 422 || /invalid.*refresh|refresh.*token.*(not found|already used|revoked)/i.test(e.message ?? "");
}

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
  const [profileChecked, setProfileChecked] = useState(false);
  const [welcome, setWelcome] = useState(0);
  const sessionRef = useRef<Session | null>(null);
  sessionRef.current = session;

  const load = useCallback(async (s: Session | null) => {
    if (!s) { setProfile(null); setIsAdmin(false); setKyc("none"); setProfileChecked(true); return; }
    const uid = s.user.id;
    // Au plus 3 comptes différents par appareil : le 4e est déconnecté aussitôt.
    if (!registerDeviceAccount(uid)) {
      toast.error(`Limite atteinte : ${MAX_DEVICE_ACCOUNTS} comptes maximum sur cet appareil.`);
      await clearSessionBackup();
      await supabase.auth.signOut();
      setProfile(null); setIsAdmin(false); setKyc("none"); setProfileChecked(true);
      return;
    }
    try {
    const [p, r, k] = await Promise.all([
      supabase.from("profiles").select("id, display_name, avatar_url, email, status, welcome_bonus, withdraw_verification_required").eq("id", uid).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", uid),
      supabase.from("kyc_requests").select("status").eq("user_id", uid).order("created_at", { ascending: false }).limit(1),
    ]);
    setProfile((p.data as Profile | null) ?? null);
    setIsAdmin(!!r.data?.some((x) => x.role === "admin"));
    setKyc(((k.data?.[0]?.status as Kyc | undefined) ?? "none"));
    } finally { setProfileChecked(true); }
  }, []);

  // --- Connexion qui ne lâche jamais le joueur ---
  // Reprise depuis la copie de secours. Ne déconnecte QUE si le serveur refuse vraiment le jeton ;
  // réseau coupé ou lent = on réessaie, on ne renvoie jamais le joueur sur /login pour ça.
  const recovering = useRef(false);
  const needRecover = useRef(false);
  const refused = useRef(new Set<string>()); // copies déjà refusées par le serveur : inutile de les réessayer
  const recover = useCallback(async (): Promise<boolean> => {
    if (recovering.current) return false;
    recovering.current = true;
    try {
      const tokens = (await readSessionBackups()).filter((t) => !refused.current.has(t));
      if (tokens.length === 0) { needRecover.current = false; setSession(null); void load(null); return true; }
      // Un autre onglet (ou le client lui-même) a peut-être déjà repris la session.
      const live = (await supabase.auth.getSession()).data.session;
      if (live) { needRecover.current = false; setSession(live); void load(live); return true; }
      // On essaie chaque copie de secours (la plus récente d'abord). Une copie périmée (jeton déjà renouvelé) est
      // refusée : ce n'est PAS une raison de déconnecter tant qu'une autre copie peut marcher.
      let rejected = 0;
      for (let round = 0; round < 3; round++) {
        let network = false;
        for (const rt of tokens) {
          const { data, error } = await supabase.auth.refreshSession({ refresh_token: rt }).catch((e: unknown) => ({ data: { session: null }, error: e }));
          if (data.session) {
            needRecover.current = false;
            void saveSessionBackup(data.session.refresh_token);
            setSession(data.session); void load(data.session);
            return true;
          }
          if (isRejection(error)) { rejected++; refused.current.add(rt); } else { network = true; }
        }
        // Une reprise faite par un autre onglet pendant ce temps ?
        const again = (await supabase.auth.getSession()).data.session;
        if (again) { needRecover.current = false; setSession(again); void load(again); return true; }
        if (!network) break; // toutes les copies sont refusées par le serveur
        await new Promise((r) => setTimeout(r, 1200 * (round + 1)));
      }
      if (rejected >= tokens.length) {
        // Le serveur refuse vraiment toutes les copies : session terminée. La copie n'est PAS effacée ici (un autre onglet
        // peut être en train de la renouveler) ; seule la déconnexion voulue (Profil) ou une nouvelle connexion la remplace.
        needRecover.current = false;
        setSession(null); void load(null);
        return true;
      }
      needRecover.current = true; // réseau absent : on réessaiera
      return false;
    } finally { recovering.current = false; }
  }, [load]);

  useEffect(() => {
    // Aperçu sans base : pas de compte, le site reste consultable.
    if (!supabaseConfigured) { setReady(true); return; }
    let alive = true;
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "SIGNED_OUT") {
        // Déconnexion voulue : la copie de secours est déjà effacée, on déconnecte. Sinon (jeton perdu pendant une mise à jour,
        // course entre deux onglets…) on reprend la session au lieu de renvoyer le joueur sur /login.
        setTimeout(() => { void recover().then((done) => { if (done && alive) setReady(true); }); }, 0);
        return;
      }
      setSession(s);
      // Copie de secours à chaque nouveau jeton : la connexion survit à un vidage du stockage du navigateur.
      if (s?.refresh_token) void saveSessionBackup(s.refresh_token);
      if (event === "SIGNED_IN" || event === "USER_UPDATED") setTimeout(() => void load(s), 0);
    });
    void (async () => {
      const { data: { session: s } } = await supabase.auth.getSession();
      if (s) { void saveSessionBackup(s.refresh_token); setSession(s); setReady(true); void load(s); return; }
      // Session absente (stockage vidé, mise à jour…) : reprise depuis la copie de secours avant de dire « déconnecté ».
      const done = await recover();
      if (alive && done) setReady(true);
      // Pas de réseau : on reste sur « Connexion en cours… » et on réessaie (ci-dessous), sans jamais déconnecter.
    })();
    const retry = () => {
      if (!alive || document.visibilityState === "hidden") return;
      if (needRecover.current || (!sessionRef.current && !recovering.current)) {
        void readSessionBackup().then((rt) => { if (rt) void recover().then((done) => { if (done && alive) setReady(true); }); });
      }
    };
    const timer = setInterval(() => { if (needRecover.current) retry(); }, 4000);
    document.addEventListener("visibilitychange", retry);
    window.addEventListener("online", retry);
    window.addEventListener("focus", retry);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", retry);
      window.removeEventListener("online", retry);
      window.removeEventListener("focus", retry);
      sub.subscription.unsubscribe();
    };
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

  return <C.Provider value={{ session, ready, profile, isAdmin, kyc, welcome, dismissWelcome: () => setWelcome(0), refresh: () => load(session), profileChecked }}>{children}</C.Provider>;
}
export const useAuth = () => { const c = useContext(C); if (!c) throw new Error("AuthProvider missing"); return c; };
