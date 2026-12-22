import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowDownLeft, ArrowUpRight, ChevronDown, Eye, EyeOff, Wallet } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Amount } from "./Amount";

/**
 * Solde de l'en-tête, façon 1xBet : toucher le solde ouvre un petit panneau avec le montant (œil pour le masquer),
 * les boutons Déposer / Retirer et l'accès au Portefeuille. Retirer est donc visible sur tous les téléphones
 * (l'ancienne petite icône de l'en-tête disparaissait en dessous de 420 px).
 * `onGate` reprend la règle de l'en-tête : si l'installation de l'application est demandée, elle passe avant le dépôt / retrait.
 */
export function BalanceMenu({ onGate }: { onGate: (e: React.MouseEvent, tab: "dep" | "wd") => void }) {
  const { balance, bonus, hidden, set, ready } = useStore();
  const [open, setOpen] = useState(false);
  const masked = hidden || !ready;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Mon solde : ouvrir Déposer et Retirer"
          aria-haspopup="dialog"
          aria-expanded={open}
          className="fg-balance-pill ml-auto flex h-10 min-w-0 flex-1 items-center justify-end gap-1.5 rounded-full bg-strong px-2.5 text-strong-foreground"
        >
          <span className="fg-live-dot shrink-0 max-[420px]:hidden" />
          <span className="num truncate text-[13px] font-bold">{masked ? (ready ? "••••• F" : "… F") : <Amount value={balance} />}</span>
          <ChevronDown className={cn("size-4 shrink-0 opacity-70 transition-transform", open && "rotate-180")} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="center"
        sideOffset={10}
        collisionPadding={12}
        className="z-[60] w-[min(92vw,20rem)] rounded-2xl border-2 border-edge bg-background p-3 text-foreground"
        style={{ boxShadow: "0 5px 0 var(--edge-shadow)" }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">Mon solde</span>
          <button
            type="button"
            onClick={() => set({ hidden: !hidden })}
            aria-label={hidden ? "Afficher le solde" : "Masquer le solde"}
            className="fg-iconbtn !size-8"
          >
            {hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        <div className="mt-1 text-3xl font-extrabold leading-tight">
          {masked ? (ready ? "••••• F" : "… F") : <Amount value={balance} />}
        </div>
        <div className="mt-1 flex justify-between rounded-xl border-2 border-edge px-3 py-2 text-sm font-bold">
          <span>Solde bonus</span><span className="text-fg-green">{masked ? "••••• F" : <Amount value={bonus} />}</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <Link
            to="/wallet"
            search={{ tab: "dep" }}
            onClick={(e) => { onGate(e, "dep"); setOpen(false); }}
            className="ink-btn !min-h-12 bg-fg-green text-base text-ink"
            style={{ boxShadow: "0 4px 0 oklch(0 0 0)" }}
          >
            <ArrowDownLeft className="size-5" />Déposer
          </Link>
          <Link
            to="/wallet"
            search={{ tab: "wd" }}
            onClick={(e) => { onGate(e, "wd"); setOpen(false); }}
            className="ink-btn !min-h-12 bg-cream text-base text-ink"
            style={{ boxShadow: "0 4px 0 oklch(0 0 0)" }}
          >
            <ArrowUpRight className="size-5" />Retirer
          </Link>
        </div>
        <Link
          to="/wallet"
          onClick={() => setOpen(false)}
          className="mt-3 flex min-h-10 items-center justify-center gap-2 rounded-xl border-2 border-edge bg-card text-sm font-bold"
        >
          <Wallet className="size-4" />Portefeuille et historique
        </Link>
      </PopoverContent>
    </Popover>
  );
}
