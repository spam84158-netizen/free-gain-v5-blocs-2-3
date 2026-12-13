import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { useState, useEffect, type ReactNode } from "react";
import { Home, Trophy, Dices, User, Ticket, Plus, Eye, EyeOff, MessageCircle, ArrowUpRight, ArrowLeft } from "lucide-react";
import { Logo } from "./Logo";
import { BetSlip } from "./BetSlip";
import { Assistant } from "./Assistant";
import { WelcomeDialog } from "./WelcomeDialog";
import { useAuth } from "@/lib/auth";
import { useStore } from "@/lib/store";
import { Amount } from "./Amount";
import { ResultFx } from "./ResultFx";
import { BetSync } from "./BetSync";
import { SoundToggle } from "./SoundToggle";
import { NotifyPrompt } from "./NotifyPrompt";
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { balance, hidden, set, slip, ready } = useStore();
  const [slipOpen, setSlipOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const { session } = useAuth();
  const bare = !session || path.startsWith("/login") || path.startsWith("/terms") || path.startsWith("/faq") || path.startsWith("/privacy-policy") || path.startsWith("/reset-password");
  const { profile } = useAuth();
  const handleWalletGate = (e: React.MouseEvent, tab: "dep" | "wd") => {
    const isApp = typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true);
    if (!isApp) {
      e.preventDefault();
      window.dispatchEvent(new CustomEvent("fg:require-install", { detail: { action: tab } }));
    }
  };

  const router = useRouter();
  // Le routeur gère le défilement (haut de page sur une nouvelle page, position retrouvée au retour arrière).
  // Navigation interne demandée par le code hors composants (ex. « Recharger » dans le message de solde insuffisant) : sans rechargement de la page.
  useEffect(() => {
    const go = (e: Event) => { if ((e as CustomEvent<string>).detail === "/wallet") void router.navigate({ to: "/wallet", search: { tab: "dep" } }); };
    window.addEventListener("fg:navigate", go);
    return () => window.removeEventListener("fg:navigate", go);
  }, [router]);

  if (bare) return <>{children}</>;
  const nav = [
    { to: "/", label: "Accueil", icon: Home },
    { to: "/sports", label: "Sports", icon: Trophy },
    { to: "slip", label: "Ticket", icon: Ticket },
    { to: "/casino", label: "Casino", icon: Dices },
    { to: "/profile", label: "Profil", icon: User },
  ] as const;

  return (
    <div className="fg-shell">
      <header className="fg-header">
        <div className="fg-header-inner">
          {path !== "/" && <button onClick={() => { if (window.history.length > 1) router.history.back(); else void router.navigate({ to: "/" }); }} aria-label="Retour" className="press flex size-9 shrink-0 items-center justify-center rounded-full border bg-card"><ArrowLeft className="size-4" /></button>}
          <Link to="/" aria-label="Free Gain — Accueil" className="flex shrink-0 items-center gap-2"><Logo size={34} /><span className="fg-wordmark">FREE<span>GAIN</span></span></Link>
          <button onClick={() => set({ hidden: !hidden })} aria-label={hidden ? "Afficher le solde" : "Masquer le solde"} className="ml-auto flex min-h-11 items-center gap-1.5 rounded-xl border bg-card px-2 py-2">
            <span className="max-w-[9.5rem] text-[13px] font-semibold">{hidden || !ready ? <span className="num">{ready ? "••••• F" : "… F"}</span> : <Amount value={balance} />}</span>
            {hidden ? <EyeOff className="size-3.5 text-muted-foreground" /> : <Eye className="size-3.5 text-muted-foreground" />}
          </button>
          <div className="hidden sm:block"><SoundToggle /></div>
          <Link to="/wallet" search={{ tab: "wd" }} onClick={(e) => handleWalletGate(e, "wd")} aria-label="Retirer" className="press hidden h-8 min-[400px]:flex items-center gap-1 rounded-full border bg-card px-2.5 text-xs font-semibold"><ArrowUpRight className="size-3.5" />Retrait</Link>
          <Link to="/wallet" search={{ tab: "dep" }} onClick={(e) => handleWalletGate(e, "dep")} aria-label="Déposer" className="press bg-grad-primary flex min-h-11 items-center gap-1 rounded-xl border px-2 text-xs font-bold"><Plus className="size-3.5" />Dépôt</Link>
        </div>
      </header>

      {profile?.status === "blocked" && <div className="m-3 rounded-xl border border-loss/50 bg-loss/10 p-3 text-sm text-loss">Votre compte est suspendu. Contactez l'assistance.</div>}
      <NotifyPrompt />
      <main>{children}</main>
      <BetSync />

      <button onClick={() => setAiOpen(true)} aria-label="Assistant" className="fg-assistant-fab press bg-grad-gold flex items-center justify-center">
        <MessageCircle className="size-5" />
      </button>

      <nav className="fg-bottom-nav">
        {nav.map((n) => {
          const Icon = n.icon;
          if (n.to === "slip") return (
            <button key="slip" onClick={() => setSlipOpen(true)} className="relative flex flex-col items-center justify-center py-2">
              <span className="press relative -mt-4 flex size-12 items-center justify-center bg-grad-primary rounded-2xl glow">
                <Icon className="size-5" />
                {slip.length > 0 && <span className="num absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-loss text-[10px] font-bold text-foreground ring-2 ring-background">{slip.length}</span>}
              </span>
              <span className="mt-0.5 text-[10px] text-muted-foreground">{n.label}</span>
            </button>
          );
          const active = n.to === "/" ? path === "/" : path.startsWith(n.to);
          return (
            <Link key={n.to} to={n.to} aria-current={active ? "page" : undefined} className={cn("flex min-h-14 flex-col items-center justify-center gap-0.5 text-[10px]", active ? "text-primary" : "text-muted-foreground")}>
              <span className={cn("flex h-7 w-12 items-center justify-center rounded-full transition-colors", active && "bg-primary/15")}><Icon className="size-5" strokeWidth={active ? 2 : 1.5} /></span>{n.label}
            </Link>
          );
        })}
      </nav>
      <BetSlip open={slipOpen} onOpenChange={setSlipOpen} />
      <Assistant open={aiOpen} onOpenChange={setAiOpen} />
      <WelcomeDialog />
      <ResultFx />
    </div>
  );
}
