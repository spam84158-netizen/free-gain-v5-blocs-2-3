import { Link, useRouterState } from "@tanstack/react-router";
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
  const bare = !session || path.startsWith("/login") || path.startsWith("/terms") || path.startsWith("/faq") || path.startsWith("/reset-password") || path.startsWith("/privacy-policy");
  const { profile } = useAuth();
  const handleWalletGate = (e: React.MouseEvent, tab: "dep" | "wd") => {
    const isApp = typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true);
    if (!isApp) {
      e.preventDefault();
      window.dispatchEvent(new CustomEvent("fg:require-install", { detail: { action: tab } }));
    }
  };

  // Scroll to top on page change, but not inside a game page (preserve game state)
  useEffect(() => {
    if (!path.startsWith("/casino/")) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [path]);

  if (bare) return <>{children}</>;
  const nav = [
    { to: "/", label: "Accueil", icon: Home },
    { to: "/sports", label: "Sports", icon: Trophy },
    { to: "slip", label: "Ticket", icon: Ticket },
    { to: "/casino", label: "Casino", icon: Dices },
    { to: "/profile", label: "Profil", icon: User },
  ] as const;

  return (
    <div className="mx-auto min-h-screen max-w-md border-x pb-24">
      <header className="glass sticky top-0 z-30 border-b">
        <div className="flex items-center gap-2 px-3 py-2.5">
          {path !== "/" && <button onClick={() => { if (window.history.length > 1) window.history.back(); else window.location.assign("/"); }} aria-label="Retour" className="press flex size-9 shrink-0 items-center justify-center rounded-full border bg-card"><ArrowLeft className="size-4" /></button>}
          <Link to="/" className="shrink-0"><Logo size={22} /></Link>
          <button onClick={() => set({ hidden: !hidden })} className="ml-auto flex items-center gap-1.5 rounded-full border bg-card px-3 py-1.5">
            <span className="max-w-[9.5rem] text-[13px] font-semibold">{hidden || !ready ? <span className="num">{ready ? "••••• F" : "… F"}</span> : <Amount value={balance} />}</span>
            {hidden ? <EyeOff className="size-3.5 text-muted-foreground" /> : <Eye className="size-3.5 text-muted-foreground" />}
          </button>
          <SoundToggle />
          <Link to="/wallet" search={{ tab: "wd" }} onClick={(e) => handleWalletGate(e, "wd")} aria-label="Retirer" className="press hidden h-8 min-[400px]:flex items-center gap-1 rounded-full border bg-card px-2.5 text-xs font-semibold"><ArrowUpRight className="size-3.5" />Retrait</Link>
          <Link to="/wallet" search={{ tab: "dep" }} onClick={(e) => handleWalletGate(e, "dep")} aria-label="Déposer" className="press shine bg-grad-primary flex h-8 items-center gap-1 rounded-full px-3 text-xs font-bold"><Plus className="size-3.5" />Dépôt</Link>
        </div>
      </header>

      {profile?.status === "blocked" && <div className="m-3 rounded-xl border border-loss/50 bg-loss/10 p-3 text-sm text-loss">Votre compte est suspendu. Contactez l'assistance.</div>}
      <NotifyPrompt />
      <main>{children}</main>
      <BetSync />

      <button onClick={() => setAiOpen(true)} aria-label="Assistant" className="press shine bg-grad-gold fixed bottom-24 right-[max(1rem,calc(50vw-14rem))] z-30 flex size-12 items-center justify-center rounded-full shadow-card">
        <MessageCircle className="size-5" />
      </button>

      <nav className="glass fixed inset-x-0 bottom-0 z-30 mx-auto grid max-w-md grid-cols-5 border-t pb-[env(safe-area-inset-bottom)]">
        {nav.map((n) => {
          const Icon = n.icon;
          if (n.to === "slip") return (
            <button key="slip" onClick={() => setSlipOpen(true)} className="relative flex flex-col items-center justify-center py-2">
              <span className="press relative -mt-6 flex size-12 items-center justify-center bg-grad-primary rounded-2xl glow">
                <Icon className="size-5" />
                {slip.length > 0 && <span className="num absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-loss text-[10px] font-bold text-foreground ring-2 ring-background">{slip.length}</span>}
              </span>
              <span className="mt-0.5 text-[10px] text-muted-foreground">{n.label}</span>
            </button>
          );
          const active = n.to === "/" ? path === "/" : path.startsWith(n.to);
          return (
            <Link key={n.to} to={n.to} className={cn("flex min-h-14 flex-col items-center justify-center gap-0.5 text-[10px]", active ? "text-primary" : "text-muted-foreground")}>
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
