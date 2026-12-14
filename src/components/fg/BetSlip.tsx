import { useState } from "react";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { useStore, askTopUp } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { MIN_STAKE, potentialWin, totalOdd } from "@/lib/rules";
import { Link } from "@tanstack/react-router";
import { X, Trash2, BarChart3, Radio, Ticket } from "lucide-react";
import { useMatches } from "@/lib/use-matches";
import { MAX_ODD, MIN_ODD, leagues } from "@/lib/sports";
import { toast } from "sonner";
import { useSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";

export function BetSlip({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { slip, toggleSel, clearSlip, balance, placeBet } = useStore();
  const [mode, setMode] = useState<"single" | "combi">("combi");
  const [stake, setStake] = useState(1000);
  const [leaving, setLeaving] = useState<string[]>([]);
  const effMode = slip.length < 2 ? "single" : mode;
  const odds = (effMode === "single" ? slip.slice(0, 1) : slip).map((s) => s.odd);
  const win = potentialWin(stake, odds);

  const { list: matches } = useMatches();
  const info = (id: string) => matches.find((m) => m.id === id);
  const [busy, setBusy] = useState(false);
  const engine = useSettings().odds_engine;
  const range = engine.enabled ? `${engine.min.toFixed(2)} à ${engine.max.toFixed(2)}` : `${MIN_ODD.toFixed(2)} à ${MAX_ODD}`;
  const remove = (s: (typeof slip)[number]) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { toggleSel(s); return; }
    setLeaving((l) => [...l, s.id]);
    setTimeout(() => { toggleSel(s); setLeaving((l) => l.filter((x) => x !== s.id)); }, 260);
  };
  const submit = async () => {
    if (busy) return;
    if (stake < MIN_STAKE) { toast.error(`Mise minimale ${fmtF(MIN_STAKE)}`); return; }
    if (stake > balance) { askTopUp("parier"); return; }
    setBusy(true);
    const bet = await placeBet(stake, effMode);
    setBusy(false);
    if (typeof bet === "string") { if (/solde|recharg|dépôt/i.test(bet)) askTopUp("parier"); else toast.error("Pari refusé", { description: bet }); return; }
    toast.success(`Pari placé — n° ${bet.id}`, { description: `Gain potentiel ${fmtF(bet.stake * bet.odd)}` }); onOpenChange(false);
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="mx-auto max-h-[92dvh] max-w-lg bg-background">
        <DrawerTitle className="sr-only">Coupon de paris</DrawerTitle>
        <div className="flex items-center gap-3 px-5 pb-3 pt-2">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-fg-red text-white" style={{ boxShadow: "0 3px 0 var(--edge-shadow)" }}><Ticket className="size-6" /></span>
          <div className="min-w-0 flex-1">
            <div className="font-display text-2xl font-extrabold leading-none tracking-tight">Mon coupon</div>
            <div className="mt-1 text-sm text-muted-foreground"><span key={slip.length} className="num fg-sel-in inline-block font-bold text-foreground">{slip.length}</span> sélection{slip.length > 1 ? "s" : ""}</div>
          </div>
          {slip.length > 0 && <button onClick={clearSlip} className="press flex h-10 items-center gap-1 rounded-full px-3 text-xs font-bold text-loss"><Trash2 className="size-4" />Vider</button>}
          <button type="button" aria-label="Fermer le coupon" onClick={() => onOpenChange(false)} className="fg-iconbtn"><X className="size-5" /></button>
        </div>
        {slip.length === 0 ? (
          <div className="fg-empty mb-8"><strong>Ton coupon est vide</strong>Touche une cote sur un match pour l'ajouter ici.</div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="px-5 pb-3">
              <div role="tablist" className="relative grid grid-cols-2 rounded-full border-2 border-edge bg-card p-1">
                <span aria-hidden className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-ink transition-transform duration-300" style={{ transform: effMode === "combi" ? "translateX(100%)" : "none", transitionTimingFunction: "var(--ease-spring)" }} />
                {(["single", "combi"] as const).map((k) => (
                  <button key={k} role="tab" aria-selected={effMode === k} disabled={k === "combi" && slip.length < 2} onClick={() => setMode(k)}
                    className={cn("relative z-[1] h-10 rounded-full text-sm font-bold transition-colors disabled:opacity-40", effMode === k ? "text-cream" : "")}>
                    {k === "single" ? "Simple" : "Combiné"}
                  </button>
                ))}
              </div>
            </div>
            <ul className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 pb-4">
              {slip.map((s, i) => {
                const m = info(s.matchId);
                const out = effMode === "single" && i > 0;
                const [home, away] = m ? [m.home.name, m.away.name] : s.matchName.split(" – ");
                return (
                  <li key={s.id} className={cn("ink-card fg-sel-in p-3.5 transition-opacity", out && "opacity-50")} style={leaving.includes(s.id) ? { animation: "fg-slide-out 260ms var(--ease-out) forwards" } : undefined}>
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          {m?.live && <span className="num inline-flex items-center gap-1 rounded-full bg-fg-red px-1.5 py-0.5 text-[10px] text-white"><Radio className="size-3" />{m.minute}' · {m.score?.[0]}-{m.score?.[1]}</span>}
                          <span className="truncate">{m?.league?.name ?? leagues.find((l) => l.id === m?.leagueId)?.name ?? "Football"}</span>
                        </div>
                        <div className="mt-1 truncate font-display text-[15px] font-bold leading-tight">{home}</div>
                        <div className="truncate font-display text-[15px] font-bold leading-tight">{away ?? ""}</div>
                      </div>
                      <button aria-label={`Retirer ${s.matchName}`} onClick={() => remove(s)} className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-card"><X className="size-4" /></button>
                    </div>
                    <div className="mt-3 flex items-center gap-2 rounded-2xl bg-muted px-3 py-2">
                      <div className="min-w-0 flex-1"><div className="truncate text-[11px] text-muted-foreground">{s.market}</div><div className="truncate text-sm font-bold">{s.label}</div></div>
                      <span className="num rounded-full border-2 border-edge bg-fg-yellow px-3 py-1 text-sm font-bold text-ink">{s.odd.toFixed(2)}</span>
                    </div>
                    <Link to="/match/$id" params={{ id: s.matchId }} onClick={() => onOpenChange(false)} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold underline-offset-2 hover:underline"><BarChart3 className="size-3.5" />Direct, stats et confrontations</Link>
                  </li>
                );
              })}
            </ul>
            <div className="space-y-3 border-t-2 border-edge bg-card px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-4">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-2xl bg-muted px-3 py-2"><div className="text-[11px] text-muted-foreground">Cote totale</div><div key={totalOdd(odds).toFixed(2)} className="num fg-sel-in text-xl font-bold">{totalOdd(odds).toFixed(2)}</div></div>
                <div className="rounded-2xl border-2 border-edge bg-fg-green px-3 py-2 text-ink"><div className="text-[11px] font-semibold">Gain potentiel</div><div key={win} className="num fg-sel-in truncate text-xl font-bold">{fmtF(win)}</div></div>
              </div>
              <p className="text-[11px] text-muted-foreground">Chaque cote : {range}{effMode === "single" && slip.length > 1 ? " · en simple, seule la 1re sélection est jouée" : ""}</p>
              <label className="block text-xs font-semibold">Mise (F)
                <input inputMode="numeric" value={stake} onChange={(e) => setStake(Number(e.target.value.replace(/\D/g, "")) || 0)}
                  className="num mt-1 h-12 w-full rounded-2xl border-2 border-edge bg-background px-4 text-lg font-bold outline-none focus:shadow-[0_3px_0_var(--fg-yellow)]" />
              </label>
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                {([["+500", () => setStake(stake + 500)], ["+1 000", () => setStake(stake + 1000)], ["+5 000", () => setStake(stake + 5000)], ["½", () => setStake(Math.floor(stake / 2))], ["Max", () => setStake(Math.floor(balance))]] as const).map(([l, f]) => (
                  <button key={l} onClick={f} className="press num h-9 shrink-0 rounded-full border-2 border-edge bg-background px-3 text-xs font-bold">{l}</button>
                ))}
              </div>
              <button onClick={() => void submit()} disabled={busy} className="ink-btn h-14 w-full bg-fg-red text-base text-white">{busy ? "Vérification…" : `Placer le pari · ${fmtF(stake)}`}</button>
            </div>
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
}
