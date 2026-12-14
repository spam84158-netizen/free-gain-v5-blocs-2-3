import { useStore } from "@/lib/store";
import type { Selection } from "@/lib/sports";
import { Lock } from "lucide-react";

export function OddButton({ sel, label, compact }: { sel: Selection; label?: string; compact?: boolean }) {
  const { slip, toggleSel } = useStore();
  const locked = !(sel.odd >= 1.02);
  const active = slip.some((s) => s.id === sel.id);
  return (
    <button
      type="button"
      disabled={locked}
      aria-pressed={active}
      data-active={active}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleSel(sel); }}
      className={"fg-odd" + (compact ? " flex-col !justify-center !gap-0 py-1" : "")}
    >
      {label !== undefined && <span className={"truncate font-semibold" + (active ? "" : " text-muted-foreground")}>{label}</span>}
      <span className="num text-[13px] font-bold">{locked ? <Lock className="size-3.5" /> : sel.odd.toFixed(2)}</span>
    </button>
  );
}
