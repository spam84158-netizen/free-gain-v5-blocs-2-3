import { useState } from "react";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { useStore } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { MIN_STAKE, potentialWin, totalOdd } from "@/lib/rules";
import { X, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function BetSlip({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { slip, toggleSel, clearSlip, balance, deposited, placeBet } = useStore();
  const [mode, setMode] = useState<"single" | "combi">("combi");
  const [stake, setStake] = useState(1000);
  const effMode = slip.length < 2 ? "single" : mode;
  const odds = (effMode === "single" ? slip.slice(0, 1) : slip).map((s) => s.odd);
  const win = potentialWin(stake, odds);

  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (busy) return;
    if (stake < MIN_STAKE) { toast.error(`Mise minimale ${fmtF(MIN_STAKE)}`); return; }
    if (deposited <= 0) { toast.error("Pas de pari gratuit", { description: "Faites d'abord un dépôt pour pouvoir parier." }); return; }
    if (stake > balance) { toast.error("Solde insuffisant", { description: "Déposez pour continuer." }); return; }
    setBusy(true);
    const bet = await placeBet(stake, effMode);
    setBusy(false);
    if (typeof bet === "string") { toast.error("Pari refusé", { description: bet }); return; }
    { toast.success(`Pari placé — n° ${bet.id}`, { description: `Gain potentiel ${fmtF(bet.stake * bet.odd)}` }); onOpenChange(false); }
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="mx-auto max-w-md border-t bg-popover">
        <DrawerTitle className="sr-only">Ticket de paris</DrawerTitle>
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div>
            <div className="eyebrow">Ticket</div>
            <div className="font-display text-base font-semibold">{slip.length} sélection{slip.length > 1 ? "s" : ""}</div>
          </div>
          {slip.length > 0 && <button onClick={clearSlip} className="press flex items-center gap-1 text-xs text-loss"><Trash2 className="size-3.5" /> Tout effacer</button>}
        </div>
        {slip.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-muted-foreground">Touchez une cote pour l'ajouter au ticket.</div>
        ) : (
          <div className="max-h-[60vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-1 p-3">
              {(["single", "combi"] as const).map((k) => (
                <button key={k} disabled={k === "combi" && slip.length < 2} onClick={() => setMode(k)}
                  className={cn("press h-9 rounded-md border text-xs font-medium disabled:opacity-40", effMode === k ? "border-foreground bg-foreground text-background" : "")}>
                  {k === "single" ? "Simple" : "Combiné"}
                </button>
              ))}
            </div>
            {slip.map((s) => (
              <div key={s.id} className="flex items-start gap-3 border-t px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{s.label}</div>
                  <div className="truncate text-xs text-muted-foreground">{s.market} · {s.matchName}</div>
                </div>
                <span className="num text-sm font-semibold">{s.odd.toFixed(2)}</span>
                <button aria-label="Retirer" onClick={() => toggleSel(s)} className="text-muted-foreground"><X className="size-4" /></button>
              </div>
            ))}
            <div className="space-y-3 border-t p-4">
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">Cote totale</span><span className="num font-semibold">{totalOdd(odds).toFixed(2)}</span></div>
              <label className="block text-xs text-muted-foreground">Mise
                <input inputMode="numeric" value={stake} onChange={(e) => setStake(Number(e.target.value.replace(/\D/g, "")) || 0)}
                  className="num mt-1 h-11 w-full rounded-md border bg-background px-3 text-base text-foreground outline-none focus:border-primary" />
              </label>
              <div className="grid grid-cols-5 gap-1">
                {[["+500", () => setStake(stake + 500)], ["+1 000", () => setStake(stake + 1000)], ["+5 000", () => setStake(stake + 5000)], ["½", () => setStake(Math.floor(stake / 2))], ["Max", () => setStake(Math.floor(balance))]].map(([l, f]) => (
                  <button key={l as string} onClick={f as () => void} className="press num h-9 rounded-md border bg-elevated text-[11px]">{l as string}</button>
                ))}
              </div>
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">Gain potentiel</span><span className="num font-semibold text-gain">{fmtF(win)}</span></div>
              <button onClick={() => void submit()} disabled={busy} className="press disabled:opacity-60 h-12 w-full rounded-lg bg-primary font-semibold text-primary-foreground">{busy ? "Vérification…" : `Placer le pari · ${fmtF(stake)}`}</button>
            </div>
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
}
