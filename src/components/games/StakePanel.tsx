import { useStore } from "@/lib/store";
import { sfx } from "@/lib/sfx";
import { FREE_ROUND_MAX_STAKE, acceptsBonus, roundOutcome } from "@/lib/rules";
import { useSettings } from "@/lib/settings";
import { createContext, useContext, type ReactNode } from "react";
export const GameSlug = createContext("");

/** Solde jouable sur ce jeu : l'argent réel, plus le bonus seulement si l'admin a coché ce jeu. */
function usePlayable() {
  const { balance: real, bonus } = useStore();
  const settings = useSettings();
  const slug = useContext(GameSlug);
  const bonusOk = !!slug && acceptsBonus(settings.games[slug]);
  return { balance: real + (bonusOk ? bonus : 0), bonusOk, bonus };
}

export function StakeInput({ stake, setStake, disabled, compact }: { stake: number; setStake: (n: number) => void; disabled?: boolean; compact?: boolean }) {
  const { balance, bonusOk, bonus } = usePlayable();
  const q: [string, (n: number) => number][] = [["+100", (n) => n + 100], ["+500", (n) => n + 500], ["+1k", (n) => n + 1000], ["½", (n) => Math.max(100, Math.floor(n / 2))], ["x2", (n) => n * 2], ["Max", () => Math.floor(balance)]];
  if (compact) {
    const keep = ["½", "x2", "+500", "Max"];
    return (
      <div className="space-y-1.5">
        <div className="flex items-center gap-1">
          <input disabled={disabled} inputMode="numeric" value={stake} onChange={(e) => setStake(Number(e.target.value.replace(/\D/g, "")) || 0)}
            aria-label="Mise en F CFA" className="num h-10 min-w-0 flex-1 rounded-md border bg-background px-2 text-base outline-none focus:border-primary disabled:opacity-50" />
          <span className="num text-xs text-muted-foreground">F</span>
        </div>
        <div className="grid grid-cols-4 gap-1">
          {q.filter(([l]) => keep.includes(l)).map(([l, f]) => <button key={l} disabled={disabled} onClick={() => setStake(f(stake))} className="press num min-h-9 rounded-md border bg-elevated text-[11px] disabled:opacity-40">{l}</button>)}
        </div>
        {!bonusOk && bonus > 0 && <p className="text-[10px] text-muted-foreground">Bonus non valable ici.</p>}
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <span className="eyebrow w-12">Mise</span>
        <input disabled={disabled} inputMode="numeric" value={stake} onChange={(e) => setStake(Number(e.target.value.replace(/\D/g, "")) || 0)}
          aria-label="Mise en F CFA" className="num h-12 min-w-0 flex-1 rounded-md border bg-background px-3 text-base outline-none focus:border-primary disabled:opacity-50" />
        <span className="num text-sm text-muted-foreground">F</span>
      </div>
      {!bonusOk && bonus > 0 && <p className="text-[11px] text-muted-foreground">Le bonus n'est pas valable sur ce jeu.</p>}
      <div className="grid grid-cols-6 gap-1">
        {q.map(([l, f]) => <button key={l} disabled={disabled} onClick={() => setStake(f(stake))} className="press num min-h-11 rounded-lg border bg-elevated text-[11px] disabled:opacity-40">{l}</button>)}
      </div>
    </div>
  );
}

export function ActionButton({ children, onClick, disabled, tone = "primary", compact }: { children: ReactNode; onClick: () => void; disabled?: boolean; tone?: "primary" | "amber" | "loss"; compact?: boolean }) {
  const c = tone === "amber" ? "bg-amber text-primary-foreground" : tone === "loss" ? "bg-loss text-destructive-foreground" : "bg-primary text-primary-foreground";
  return <button onClick={onClick} disabled={disabled} className={`press w-full rounded-lg font-semibold disabled:opacity-40 ${compact ? "h-10 text-sm" : "h-12"} ${c}`}>{children}</button>;
}

export function History({ items }: { items: { v: string; win: boolean }[] }) {
  return (
    <div className="flex gap-1 overflow-x-auto no-scrollbar">
      {items.map((h, i) => <span key={i} className={`num shrink-0 rounded-full border px-2 py-0.5 text-[11px] ${h.win ? "border-gain/40 text-gain" : "border-loss/40 text-loss"}`}>{h.v}</span>)}
    </div>
  );
}

/** Guard stake + debit; returns true when stake was taken. */
export function useBet() {
  const { debit, credit, recordGame, lose, consumeFreeRound, freeRounds, battery } = useStore();
  const slug = useContext(GameSlug);
  const { balance, bonusOk } = usePlayable();
  return {
    balance,
    freeRounds, battery,
    take: (stake: number, label: string) => {
      // Tour offert (recharge de batterie) : mise petite, prise en charge par la maison, sans débit ni condition de mise.
      if (stake > 0 && stake <= FREE_ROUND_MAX_STAKE && consumeFreeRound(label)) return true;
      const ok = debit(stake, label, "game", bonusOk); if (ok && slug) recordGame(slug, -stake); return ok;
    },
    pay: (amount: number, label: string) => { credit(amount, label, "win"); if (slug && amount > 0) recordGame(slug, amount); },
    /** Settle a round by net result, including partial payouts that are still losses. */
    settle: (amount: number, label: string, stake: number) => {
      const outcome = roundOutcome(stake, amount);
      if (outcome === "win") credit(amount, label, "win");
      else {
        credit(amount, label, "game");
        if (outcome === "loss") lose(stake - amount);
        else sfx("end");
      }
      if (slug && amount > 0) recordGame(slug, amount);
    },
  };
}
