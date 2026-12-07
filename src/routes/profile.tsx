import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  User, Wallet, Gift, Users, Shield, Moon, LifeBuoy,
  LogOut, ShieldCheck, Ticket, ChevronRight, LogIn,
  Crown, FileText, TrendingUp
} from "lucide-react";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { fmtF } from "@/lib/format";
import { TelegramCard } from "@/components/fg/TelegramCard";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Mon compte — Free Gain" },
      { name: "description", content: "Mes paris, portefeuille, parrainage et réglages." },
      { property: "og:title", content: "Mon compte — Free Gain" },
    ],
  }),
  component: Profile,
});

function Profile() {
  const { bets, theme, set, balance } = useStore();
  const { session, profile, isAdmin, kyc } = useAuth();
  const qc = useQueryClient();
  const nav = useNavigate();

  const kycLabel = {
    none: "À faire",
    pending: "En cours d'examen",
    approved: "Vérifiée",
    rejected: "Refusée, à refaire",
  }[kyc];

  const name = profile?.display_name ?? "Joueur";

  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();

    try {
      ["fg-user-phone", "fg-phone-confirmed", "fg-pending-phone"]
        .forEach((k) => localStorage.removeItem(k));
    } catch {}

    await supabase.auth.signOut();
    nav({ to: "/login", replace: true });
  };

  type RowProps = {
    icon: typeof User;
    label: string;
    right?: string;
    to?: "/admin" | "/invest" | "/wallet" | "/promos" |
      "/referral" | "/bets" | "/daily" | "/faq" |
      "/terms" | "/privacy-policy";
    onClick?: () => void;
    danger?: boolean;
  };

  const Row = ({ icon: I, label, right, to, onClick, danger }: RowProps) => {
    const inner = (
      <>
        <I className="size-4" strokeWidth={1.5} />
        <span className="flex-1">{label}</span>
        {right && <span className="text-xs text-muted-foreground">{right}</span>}
        {!danger && <ChevronRight className="size-4 text-muted-foreground" />}
      </>
    );

    const cls = cn(
      "flex min-h-12 w-full items-center gap-3 px-4 text-left text-sm hover:bg-accent/40",
      danger && "text-loss"
    );

    return to
      ? <Link to={to} className={cls}>{inner}</Link>
      : <button onClick={onClick} className={cls}>{inner}</button>;
  };

  return (
    <div>
      <section className="flex items-center gap-3 border-b p-4">
        <span className="flex size-12 items-center justify-center rounded-full bg-flame font-display text-lg font-bold text-primary-foreground">
          {profile?.avatar_url
            ? <img src={profile.avatar_url} alt="" className="size-12 rounded-full object-cover" />
            : name[0]}
        </span>

        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">
            {session ? name : "Non connecté"}
          </div>
          <div className="truncate text-xs text-muted-foreground">
            {session
              ? profile?.email
              : <Link to="/login" className="text-primary underline">
                  Se connecter avec Google ou GitHub
                </Link>}
          </div>
        </div>

        <span className="rounded-full border border-amber/40 bg-amber/10 px-2 py-0.5 text-[10px] font-semibold text-amber">
          Niveau Bronze
        </span>
      </section>

      <div className="m-3 overflow-hidden rounded-lg border bg-card">
        <div className="eyebrow px-4 pb-1 pt-3">Compte</div>

        <Row icon={Ticket} label="Mes paris"
          right={`${bets.filter((b) => b.status === "open").length} en cours`}
          to="/bets" />

        <Row icon={Wallet} label="Portefeuille"
          right={fmtF(balance)} to="/wallet" />

        <Row icon={TrendingUp} label="Investissement"
          right="500 F – 500 000 F" to="/invest" />

        <Row icon={Gift} label="Gains du jour : roue & quiz" to="/daily" />

        <Row icon={ShieldCheck} label="Vérification d'identité"
          right={kycLabel} to="/wallet" />

        {isAdmin && (
          <Row icon={Crown} label="Panneau administrateur"
            right="Privé" to="/admin" />
        )}

        <Row icon={Gift} label="Promotions & missions" to="/promos" />
        <Row icon={Users} label="Parrainage" to="/referral" />

        <div className="eyebrow border-t px-4 pb-1 pt-3">Préférences</div>

        <Row icon={Moon} label="Thème"
          right={theme === "dark" ? "Sombre" : "Clair"}
          onClick={() => set({ theme: theme === "dark" ? "light" : "dark" })} />

        <Row icon={Shield} label="Jeu responsable"
          right="Limites, pause"
          onClick={() => toast("Consultez les paramètres de jeu responsable.")} />

        <Row icon={FileText} label="Politique de confidentialité" to="/privacy-policy" />
        <Row icon={Shield} label="Conditions d'utilisation" to="/terms" />
        <Row icon={LifeBuoy} label="FAQ" to="/faq" />
        <Row icon={LifeBuoy} label="Assistance"
          onClick={() => toast("Utilisez le bouton assistant en bas à droite.")} />

        <div className="border-t">
          {session
            ? <Row icon={LogOut} label="Se déconnecter" danger onClick={signOut} />
            : <Row icon={LogIn} label="Se connecter" onClick={() => nav({ to: "/login" })} />}
        </div>
      </div>

      <div className="mx-3 mb-3">
        <div className="eyebrow mb-1.5 px-1">Communauté</div>
        <TelegramCard />
      </div>

      <p className="px-4 pb-6 text-center text-[11px] text-muted-foreground">
        18+ · Jouer comporte des risques.
      </p>
    </div>
  );
}
