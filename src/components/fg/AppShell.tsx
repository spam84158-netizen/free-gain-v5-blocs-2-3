import { shouldInviteInstall } from "@/lib/install";
import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { useState, useEffect, useRef, type ReactNode } from "react";
import { Home, Trophy, Dices, User, Ticket, Plus, Eye, EyeOff, ArrowUpRight, ArrowLeft, Wallet, ScrollText, Gift, Percent, Users, TrendingUp, HelpCircle, Crown, Tv, MessagesSquare, Bell } from "lucide-react";
import { Logo } from "./Logo";
import { BetSlip } from "./BetSlip";
import { WelcomeDialog } from "./WelcomeDialog";
import { useAuth } from "@/lib/auth";
import { supabaseConfigured } from "@/lib/supabase/client";
import { useStore } from "@/lib/store";
import { Amount } from "./Amount";
import { ResultFx } from "./ResultFx";
import { BetSync } from "./BetSync";
import { SoundToggle } from "./SoundToggle";
import { NotifyPrompt } from "./NotifyPrompt";
import { cn } from "@/lib/utils";
import { Garland, useFestive } from "./Festive";
import { openMessages, useUnreadMessages } from "@/lib/messages-bus";

const dock = [
  { to: "/", label: "Accueil", icon: Home },
  { to: "/sports", label: "Matchs", icon: Trophy },
  { to: "slip", label: "Coupon", icon: Ticket },
  { to: "/casino", label: "Casino", icon: Dices },
  { to: "/profile", label: "Profil", icon: User },
] as const;

const rail = [
  { to: "/", label: "Accueil", icon: Home },
  { to: "/sports", label: "Matchs & paris", icon: Trophy },
  { to: "/tv", label: "Free Gain TV", icon: Tv },
  { to: "/bets", label: "Mes coupons", icon: ScrollText },
  { to: "/casino", label: "Casino", icon: Dices },
  { to: "/daily", label: "Quiz foot", icon: Gift },
  { to: "/groupe", label: "Communauté", icon: MessagesSquare },
  { to: "/promos", label: "Promotions", icon: Percent },
  { to: "/referral", label: "Parrainage", icon: Users },
  { to: "/invest", label: "Investissement", icon: TrendingUp },
  { to: "/profile", label: "Profil", icon: User },
  { to: "/faq", label: "Aide", icon: HelpCircle },
] as const;

const isActive = (path: string, to: string) => (to === "/" ? path === "/" : path.startsWith(to));

export function AppShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { balance, hidden, set, slip, ready } = useStore();
  const [slipOpen, setSlipOpen] = useState(false);
  const { session, profile, isAdmin } = useAuth();
  const bare = (!session && supabaseConfigured) || path.startsWith("/login") || path.startsWith("/terms") || path.startsWith("/faq") || path.startsWith("/privacy-policy") || path.startsWith("/reset-password");
  const handleWalletGate = (e: React.MouseEvent, tab: "dep" | "wd") => {
    if (shouldInviteInstall()) {
      e.preventDefault();
      window.dispatchEvent(new CustomEvent("fg:require-install", { detail: { action: tab } }));
    }
  };

  const festive = useFestive();
  const unreadMsgs = useUnreadMessages();
  const router = useRouter();
  useEffect(() => {
    const go = (e: Event) => { if ((e as CustomEvent<string>).detail === "/wallet") void router.navigate({ to: "/wallet", search: { tab: "dep" } }); };
    window.addEventListener("fg:navigate", go);
    return () => window.removeEventListener("fg:navigate", go);
  }, [router]);
  // Ouverture du coupon demandée depuis une page (ex. barre « Voir le coupon » des matchs).
  useEffect(() => {
    const open = () => setSlipOpen(true);
    window.addEventListener("fg:open-slip", open);
    return () => window.removeEventListener("fg:open-slip", open);
  }, []);

  // Animation du compteur à chaque ajout / retrait.
  const [bump, setBump] = useState(0);
  const prev = useRef(slip.length);
  useEffect(() => { if (prev.current !== slip.length) setBump((b) => b + 1); prev.current = slip.length; }, [slip.length]);

  if (bare) return <>{children}</>;
  const activeIdx = dock.findIndex((n) => n.to !== "slip" && isActive(path, n.to));

  return (
    <div className="fg-shell">
      <aside className="fg-rail" aria-label="Navigation principale">
        <Link to="/" className="mb-4 flex items-center gap-2 px-2"><Logo size={40} /><span className="fg-wordmark text-2xl">FREE<span>GAIN</span></span></Link>
        {rail.map((n) => (
          <Link key={n.to} to={n.to} aria-current={isActive(path, n.to) ? "page" : undefined}><n.icon className="size-5" />{n.label}</Link>
        ))}
        {isAdmin && <Link to="/admin" aria-current={path.startsWith("/admin") ? "page" : undefined}><Crown className="size-5" />Administration</Link>}
        <button type="button" onClick={() => setSlipOpen(true)} className="mt-auto !justify-between !border-edge bg-fg-red !text-white" style={{ boxShadow: "0 4px 0 var(--edge-shadow)" }}>
          <span className="flex items-center gap-3"><Ticket className="size-5" />Coupon</span>
          <span key={bump} className={cn("num flex min-w-7 justify-center rounded-full border-2 border-edge bg-fg-yellow px-1.5 text-sm font-bold text-ink", bump && "fg-bump")}>{slip.length}</span>
        </button>
      </aside>

      <header className="fg-header">
        <div className="fg-header-inner">
          {path !== "/" ? (
            <button onClick={() => { if (window.history.length > 1) router.history.back(); else void router.navigate({ to: "/" }); }} aria-label="Retour" className="fg-iconbtn"><ArrowLeft className="size-5" /></button>
          ) : (
            <Link to="/" aria-label="Free Gain — Accueil" className="fg-header-logo-m flex shrink-0 items-center gap-1.5"><Logo size={34} /><span className="fg-wordmark hidden min-[440px]:inline">FREE<span>GAIN</span></span></Link>
          )}
          <button onClick={() => set({ hidden: !hidden })} aria-label={hidden ? "Afficher le solde" : "Masquer le solde"} className="ml-auto flex h-10 min-w-0 items-center gap-2 rounded-full bg-strong px-3 text-strong-foreground">
            <span className="fg-live-dot shrink-0" />
            <span className="num truncate text-[13px] font-bold">{hidden || !ready ? (ready ? "••••• F" : "… F") : <Amount value={balance} />}</span>
            {hidden ? <EyeOff className="size-4 shrink-0 opacity-70" /> : <Eye className="size-4 shrink-0 opacity-70" />}
          </button>
          <Link to="/tv" aria-label="Free Gain TV" aria-current={path.startsWith("/tv") ? "page" : undefined} className="fg-iconbtn shrink-0"><Tv className="size-5" /></Link>
          {session && <button type="button" onClick={openMessages} aria-label={unreadMsgs > 0 ? `Notifications, ${unreadMsgs} non lue${unreadMsgs > 1 ? "s" : ""}` : "Notifications"} className="fg-iconbtn relative shrink-0"><Bell className="size-5" />{unreadMsgs > 0 && <span className="num absolute -right-1 -top-1 flex min-w-4 items-center justify-center rounded-full border border-edge bg-fg-red px-1 text-[10px] font-bold leading-4 text-white">{unreadMsgs > 9 ? "9+" : unreadMsgs}</span>}</button>}
          <div className="hidden sm:block"><SoundToggle /></div>
          <span className="hidden min-[420px]:contents"><Link to="/wallet" search={{ tab: "wd" }} onClick={(e) => handleWalletGate(e, "wd")} aria-label="Retirer" className="fg-iconbtn"><ArrowUpRight className="size-5" /></Link></span>
          <Link to="/wallet" search={{ tab: "dep" }} onClick={(e) => handleWalletGate(e, "dep")} aria-label="Déposer" className="ink-btn !min-h-10 shrink-0 bg-fg-red !px-3 text-sm text-white"><Plus className="size-4" strokeWidth={3} />Dépôt</Link>
          <span className="hidden lg:contents"><Link to="/wallet" aria-label="Portefeuille" className="fg-iconbtn"><Wallet className="size-5" /></Link></span>
        </div>
        {festive && <Garland />}
      </header>

      <div className="fg-shell-body">
        {profile?.status === "blocked" && <div className="ink-card m-3 bg-fg-red p-3 text-sm font-semibold text-white">Votre compte est suspendu. Contactez l'assistance.</div>}
        <NotifyPrompt />
        <main key={path.split("/")[1] ?? ""} className="fg-page">{children}</main>
      </div>
      <BetSync />

      <nav className="fg-dock" aria-label="Navigation">
        <div className="fg-dock-bar">
          {activeIdx >= 0 && <span className="fg-dock-pill" style={{ transform: `translateX(${activeIdx * 100}%)` }} aria-hidden />}
          {dock.map((n) => {
            const Icon = n.icon;
            if (n.to === "slip") return (
              <button key="slip" type="button" onClick={() => setSlipOpen(true)} aria-label={`Coupon, ${slip.length} sélection${slip.length > 1 ? "s" : ""}`} className="relative z-[2] flex flex-col items-center">
                <span className="fg-dock-slip">
                  <Icon className="size-6" />
                  {slip.length > 0 && <span key={bump} className="fg-dock-badge fg-bump">{slip.length}</span>}
                </span>
              </button>
            );
            const active = isActive(path, n.to);
            return (
              <Link key={n.to} to={n.to} aria-current={active ? "page" : undefined}>
                <Icon className="size-5" strokeWidth={active ? 2.6 : 2} />{n.label}
              </Link>
            );
          })}
        </div>
      </nav>
      <BetSlip open={slipOpen} onOpenChange={setSlipOpen} />
      <WelcomeDialog />
      <ResultFx />
    </div>
  );
}
