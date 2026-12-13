import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { Selection } from "@/lib/sports";

export function OddButton({ sel, label, compact }: { sel: Selection; label?: string; compact?: boolean }) {
  const { slip, toggleSel } = useStore();
  const locked = !(sel.odd >= 1.02);
  const active = slip.some((s) => s.id === sel.id);
  return (
    <button
      disabled={locked}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleSel(sel); }}
      className={cn(
        "press flex min-h-11 disabled:opacity-40 flex-1 items-center justify-between gap-1 rounded-md border px-2 text-xs transition-colors",
        compact ? "flex-col justify-center gap-0 py-1" : "",
        active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-elevated hover:border-muted-foreground",
      )}
    >
      {label !== undefined && <span className={cn("truncate", active ? "" : "text-muted-foreground")}>{label}</span>}
      <span className="num font-semibold">{locked ? "🔒" : sel.odd.toFixed(2)}</span>
    </button>
  );
}
