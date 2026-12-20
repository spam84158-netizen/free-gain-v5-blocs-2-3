import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { User, Wallet, Gift, Users, Shield, LifeBuoy, LogOut, ShieldCheck, Ticket, ChevronRight, LogIn, Crown, TrendingUp, Bell, MessagesSquare } from "lucide-react";
import { useStore } from "@/lib/store";
import { loyaltyLevel } from "@/lib/rules";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase/client";
import { clearSessionBackup } from "@/lib/session-backup";
import { useQueryClient } from "@tanstack/react-query";
import { fmtF } from "@/lib/format";
import { TelegramCard } from "@/components/fg/TelegramCard";
import { cn } from "@/lib/utils";
import { THEMES } from "@/lib/theme";
import { Check, Palette, Volume2, VolumeX, Pencil, Smartphone, Minus, Plus, ZoomIn } from "lucide-react";
import { useState } from "react";
import { UI_SCALE_DEFAULT, UI_SCALE_MAX, UI_SCALE_MIN, UI_SCALE_STEP, getUiScale, setUiScale } from "@/lib/ui-scale";
import { isInstalledApp } from "@/lib/install";
import { useSoundSetting } from "@/lib/use-sound";
import { sfx } from "@/lib/sfx";
import { openMessages, useUnreadMessages } from "@/lib/messages-bus";

export const Route = createFileRoute("/profile")({
  head: () => ({ meta: [
    { title: "Mon compte — Christmas Free Gain" },
    { name: "description", content: "Mes paris, portefeuille, parrainage, jeu responsable et réglages." },
    { property: "og:title", content: "Mon compte — Christmas Free Gain" },
    { property: "og:description", content: "Mes paris et réglages Christmas Free Gain." },
  ] }),
  component: Profile,
});

type AccountLink = "/admin" | "/verification" | "/edit-profile" | "/invest" | "/wallet" | "/promos" | "/groupe" | "/referral" | "/bets" | "/daily" | "/faq" | "/assistant" | "/terms" | "/privacy-policy";

function AccountRow({
  icon: Icon,
  label,
  right,
  to,
  onClick,
  danger,
  tone = "bg-fg-yellow",
  numeric,
}: {
  icon: typeof User;
  label: string;
  right?: string;
  to?: AccountLink;
  onClick?: () => void;
  danger?: boolean;
  tone?: string;
  numeric?: boolean;
}) {
  const content = (
    <>
      <span className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-edge text-foreground",
        danger ? "bg-cream" : tone,
      )}>
        <Icon className="size-5" strokeWidth={2} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-sm font-bold leading-snug">{label}</span>
        {right && (
          <span className={cn("mt-0.5 block text-xs text-muted-foreground", numeric && "num")}>
            {right}
          </span>
        )}
      </span>
      <ChevronRight className="size-5 shrink-0" />
    </>
  );
  const className = cn(
    "ink-card press flex min-h-16 w-full items-center gap-3 p-3 text-left",
    danger && "!bg-fg-red !text-cream",
  );
  return to
    ? <Link to={to} className={className}>{content}</Link>
    : <button type="button" onClick={onClick} className={className}>{content}</button>;
}

function Profile() {
  const { bets, theme, set, balance, wagered } = useStore();
  const loyalty = loyaltyLevel(wagered);
  const { session, profile, isAdmin, kyc } = useAuth();
  const qc = useQueryClient();
  const nav = useNavigate();
  const { volume, setVolume } = useSoundSetting();
  const unreadMsgs = useUnreadMessages();
  const [uiScale, setUiScaleState] = useState(() => getUiScale());
  const changeScale = (v: number) => setUiScaleState(setUiScale(v));
  const installed = typeof window !== "undefined" && isInstalledApp();
  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    try {
      ["fg-user-phone", "fg-phone-confirmed", "fg-pending-phone"].forEach((k) => localStorage.removeItem(k));
    } catch { /* ignore */ }
    await clearSessionBackup();
    await supabase.auth.signOut();
    nav({ to: "/login", replace: true });
  };
  const kycLabel = {
    none: "À faire",
    pending: "En cours d'examen",
    approved: "Vérifiée",
    rejected: "Refusée, à refaire",
  }[kyc];
  const name = profile?.display_name ?? "Joueur";

  return (
    <div className="fg-content-page fg-stagger space-y-5 px-4 pb-8 pt-3">
      <section
        className="rounded-[24px] border-2 border-edge bg-ink p-4 text-cream"
        style={{ boxShadow: "0 6px 0 var(--fg-yellow)" }}
        aria-labelledby="account-title"
      >
        <div className="flex items-center justify-between gap-3">
          <span className="eyebrow">Votre espace personnel</span>
          <span className="flex items-center gap-1.5 rounded-full border-2 border-edge bg-fg-yellow px-3 py-1 text-[10px] font-bold text-ink">
            <Crown className="size-3.5" />Niveau {loyalty.name}
          </span>
        </div>
        <div className="mt-3" aria-label="Progression du niveau de fidélité">
          <div className="h-2 overflow-hidden rounded-full border border-edge bg-cream/20">
            <div className="h-full rounded-full bg-fg-yellow transition-all" style={{ width: `${Math.round(loyalty.progress * 100)}%` }} />
          </div>
          <p className="mt-1 text-[11px] opacity-80">{loyalty.next ? `Encore ${fmtF(loyalty.remaining)} de mises pour le niveau ${loyalty.next}` : "Niveau maximum atteint"}</p>
        </div>
        <div className="mt-4 flex items-center gap-3.5">
          <Link to={session ? "/edit-profile" : "/login"} aria-label="Modifier ma photo de profil" className="relative shrink-0">
            <span className="flex size-16 items-center justify-center overflow-hidden rounded-full border-2 border-edge bg-fg-yellow font-display text-2xl font-extrabold text-ink">
              {profile?.avatar_url
                ? <img src={profile.avatar_url} alt="" className="size-full object-cover" />
                : name[0]}
            </span>
            {session && <span className="absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full border-2 border-edge bg-fg-red text-white"><Pencil className="size-3" /></span>}
          </Link>
          <div className="min-w-0">
            <h1 id="account-title" className="truncate font-display font-extrabold">
              {session ? name : "Non connecté"}
            </h1>
            <div className="mt-1 break-words text-sm">
              {session
                ? <span className="opacity-75">{profile?.email}</span>
                : <Link to="/login" className="underline underline-offset-4">Se connecter avec Google ou GitHub</Link>}
            </div>
          </div>
        </div>
        {session && <Link to="/edit-profile" className="ink-btn press mt-4 w-full bg-fg-yellow text-sm text-ink"><Pencil className="size-4" />Modifier mon profil</Link>}
      </section>

      <section aria-labelledby="account-menu">
        <div className="mb-3">
          <div className="eyebrow">Tout à portée de main</div>
          <h2 id="account-menu" className="font-display text-xl font-extrabold">Mon compte</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <AccountRow icon={Ticket} label="Mes paris" right={`${bets.filter((b) => b.status === "open").length} en cours`} to="/bets" />
          <AccountRow icon={Wallet} label="Portefeuille" right={fmtF(balance)} numeric to="/wallet" />
          <AccountRow icon={TrendingUp} label="Investissement" right="500 F – 500 000 F" numeric tone="bg-fg-green" to="/invest" />
          <AccountRow icon={Gift} label="Quiz foot" tone="bg-fg-green" to="/daily" />
          <AccountRow icon={ShieldCheck} label="Vérification d'identité" right={kycLabel} tone="bg-cream" to="/verification" />
          {isAdmin && <AccountRow icon={Crown} label="Panneau administrateur" right="Privé" to="/admin" />}
          <AccountRow icon={Gift} label="Promotions & missions" to="/promos" />
          <AccountRow icon={Users} label="Parrainage" to="/referral" />
          <AccountRow icon={MessagesSquare} label="Communauté" right="Le groupe de tous les joueurs" tone="bg-fg-green" to="/groupe" />
        </div>
      </section>

      <section aria-labelledby="preferences-menu">
        <div className="mb-3">
          <div className="eyebrow">À votre façon</div>
          <h2 id="preferences-menu" className="font-display text-xl font-extrabold">Préférences & aide</h2>
        </div>
        <div className="ink-card mb-3 p-3.5" role="group" aria-labelledby="theme-title">
          <div className="mb-3 flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-fg-pink text-ink"><Palette className="size-5" /></span>
            <span className="min-w-0">
              <span id="theme-title" className="block font-display text-sm font-bold leading-snug">Couleur de l'application</span>
              <span className="block text-xs text-muted-foreground">Choisissez celle qui vous convient</span>
            </span>
          </div>
          <div className="fg-theme-grid">
            {THEMES.map((t) => (
              <button key={t.id} type="button" className="fg-theme-swatch" aria-pressed={theme === t.id} aria-label={`Couleur ${t.label}`} onClick={() => set({ theme: t.id })}>
                <span style={{ background: t.swatch, color: t.dark ? "#fff" : "#1a1512" }}>{theme === t.id && <Check className="size-5" strokeWidth={3} />}</span>
                <span className="truncate">{t.label}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="ink-card mb-3 p-3.5">
          <label htmlFor="sound-volume" className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-fg-green text-ink">{volume > 0 ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}</span>
            <span className="min-w-0 flex-1 font-display text-sm font-bold leading-snug">Volume des sons</span>
            <span className="num shrink-0 text-sm font-bold">{volume} %</span>
          </label>
          <input
            id="sound-volume" type="range" min={0} max={100} step={5} value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            onPointerUp={() => sfx("click")} onKeyUp={() => sfx("click")}
            className="mt-3 h-8 w-full accent-[var(--color-primary)]"
          />
        </div>
        <div className="ink-card mb-3 p-3.5">
          <label htmlFor="ui-scale" className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-fg-yellow text-ink"><ZoomIn className="size-5" /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-sm font-bold leading-snug">Taille de l'application</span>
              <span className="block text-xs text-muted-foreground">Plus petit ou plus grand, comme le volume</span>
            </span>
            <span className="num shrink-0 text-sm font-bold">{uiScale} %</span>
          </label>
          <div className="mt-3 flex items-center gap-2">
            <button type="button" aria-label="Diminuer la taille" disabled={uiScale <= UI_SCALE_MIN} onClick={() => changeScale(uiScale - UI_SCALE_STEP)} className="press ink-card flex size-10 shrink-0 items-center justify-center !rounded-full bg-cream text-ink disabled:opacity-40"><Minus className="size-4" /></button>
            <input
              id="ui-scale" type="range" min={UI_SCALE_MIN} max={UI_SCALE_MAX} step={UI_SCALE_STEP} value={uiScale}
              onChange={(e) => changeScale(Number(e.target.value))}
              className="h-8 min-w-0 flex-1 accent-[var(--color-primary)]"
            />
            <button type="button" aria-label="Augmenter la taille" disabled={uiScale >= UI_SCALE_MAX} onClick={() => changeScale(uiScale + UI_SCALE_STEP)} className="press ink-card flex size-10 shrink-0 items-center justify-center !rounded-full bg-cream text-ink disabled:opacity-40"><Plus className="size-4" /></button>
          </div>
          {uiScale !== UI_SCALE_DEFAULT && <button type="button" onClick={() => changeScale(UI_SCALE_DEFAULT)} className="mt-2 w-full text-center text-xs font-bold underline">Revenir à la taille normale (100 %)</button>}
        </div>
        {!installed && (
          <div className="ink-card mb-3 p-3.5">
            <button type="button" onClick={() => window.dispatchEvent(new Event("fg:open-install"))} className="flex w-full items-center gap-3 text-left">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-fg-green text-ink"><Smartphone className="size-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-sm font-bold leading-snug">Installer l'application</span>
                <span className="block text-xs text-muted-foreground">Plein écran, sans la barre du navigateur</span>
              </span>
              <ChevronRight className="size-5 shrink-0" />
            </button>
          </div>
        )}
        <div className="mb-3">
          <AccountRow icon={Bell} label="Notifications" right={unreadMsgs > 0 ? `${unreadMsgs} non lue${unreadMsgs > 1 ? "s" : ""}` : "Annonces et messages de l'équipe"} tone="bg-fg-yellow" onClick={openMessages} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <AccountRow icon={Shield} label="Jeu responsable" right="Limites, pause" tone="bg-cream" onClick={() => toast("Limites de dépôt, perte, session et auto-exclusion")} />
          <AccountRow icon={LifeBuoy} label="FAQ" tone="bg-cream" to="/faq" />
          <AccountRow icon={Shield} label="Conditions d'utilisation" tone="bg-cream" to="/terms" />
          <AccountRow icon={Shield} label="Politique de confidentialité" tone="bg-cream" to="/privacy-policy" />
          <AccountRow icon={LifeBuoy} label="Assistance" tone="bg-fg-pink" to="/assistant" />
        </div>
      </section>

      <section aria-label="Session">
        {session
          ? <AccountRow icon={LogOut} label="Se déconnecter" danger onClick={signOut} />
          : <AccountRow icon={LogIn} label="Se connecter" onClick={() => nav({ to: "/login" })} />}
      </section>

      <section aria-label="Communauté">
        <div className="eyebrow mb-3">On reste ensemble · Communauté</div>
        <TelegramCard />
      </section>
      <p className="text-center text-xs text-muted-foreground">18+ · Jouer comporte des risques.</p>
    </div>
  );
}
