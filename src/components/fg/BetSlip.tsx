import { useState } from "react";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { useStore, askTopUp } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { MIN_STAKE, potentialWin, totalOdd } from "@/lib/rules";
import { Link } from "@tanstack/react-router";
import { X, Trash2, BarChart3, Radio } from "lucide-react";
import { useMatches } from "@/lib/use-matches";
import { MAX_ODD, MIN_ODD } from "@/lib/sports";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function BetSlip({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { slip, toggleSel, clearSlip, balance, placeBet } = useStore();
  const [mode, setMode] = useState<"single" | "combi">("combi");
  const [stake, setStake] = useState(1000);
  const effMode = slip.length < 2 ? "single" : mode;
  const odds = (effMode === "single" ? slip.slice(0, 1) : slip).map((s) => s.odd);
  const win = potentialWin(stake, odds);

  const { list: matches } = useMatches();
  const info = (id: string) => matches.find((m) => m.id === id);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (busy) return;
    if (stake < MIN_STAKE) { toast.error(`Mise minimale ${fmtF(MIN_STAKE)}`); return; }
    if (stake > balance) { askTopUp("parier"); return; }
    setBusy(true);
    const bet = await placeBet(stake, effMode);
    setBusy(false);
    if (typeof bet === "string") { if (/solde|recharg|dépôt/i.test(bet)) askTopUp("parier"); else toast.error("Pari refusé", { description: bet }); return; }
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
          <button type="button" aria-label="Fermer le ticket" onClick={() => onOpenChange(false)} className="press flex size-11 items-center justify-center rounded-xl border"><X className="size-4" /></button>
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
            {slip.map((s) => {
              const m = info(s.matchId);
              return (
                <div key={s.id} className="border-t px-4 py-3">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                        {m?.live && <span className="num inline-flex items-center gap-1 rounded bg-loss/15 px-1 text-[10px] font-semibold text-loss"><Radio className="size-3" />{m.minute}' · {m.score?.[0]}-{m.score?.[1]}</span>}
                        <span className="truncate">{s.matchName}</span>
                      </div>
                      <div className="mt-0.5 flex items-baseline gap-2"><span className="text-sm font-semibold">{s.label}</span><span className="truncate text-xs text-muted-foreground">{s.market}</span></div>
                    </div>
                    <span className="num rounded-md bg-primary/10 px-2 py-1 text-sm font-bold text-primary">{s.odd.toFixed(2)}</span>
                    <button aria-label="Retirer" onClick={() => toggleSel(s)} className="p-1 text-muted-foreground"><X className="size-4" /></button>
                  </div>
                  <Link to="/match/$id" params={{ id: s.matchId }} onClick={() => onOpenChange(false)} className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-primary"><BarChart3 className="size-3" />Direct, stats et confrontations</Link>
                </div>
              );
            })}
            <div className="sticky bottom-0 space-y-3 border-t bg-popover p-4">
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">Cote totale <span className="text-[10px]">(chaque cote : {MIN_ODD.toFixed(2)} à {MAX_ODD})</span></span><span className="num font-semibold">{totalOdd(odds).toFixed(2)}</span></div>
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
