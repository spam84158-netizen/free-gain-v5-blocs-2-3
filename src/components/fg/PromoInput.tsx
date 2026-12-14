import { useState } from "react";
import { Tag, Loader2, Check, X } from "lucide-react";
import { toast } from "sonner";
import { applyPromoCode } from "@/lib/promo";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

export function PromoInput({ className }: { className?: string }) {
  const { session } = useAuth();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<"idle" | "ok" | "err">("idle");

  const apply = async () => {
    if (!code.trim() || !session?.user.id) return;
    setBusy(true); setState("idle");
    const r = await applyPromoCode(code, session.user.id);
    setBusy(false);
    if (r.ok) {
      setState("ok");
      toast.success(r.message);
      setCode("");
      setTimeout(() => setState("idle"), 3000);
    } else {
      setState("err");
      toast.error(r.error);
      setTimeout(() => setState("idle"), 2500);
    }
  };

  return (
    <div className={cn("space-y-3 text-foreground", className)}>
      <div className="eyebrow flex items-center gap-2"><Tag className="size-3" />Code promo</div>
      <div className={cn(
        "ink-card flex min-h-16 items-center gap-2 bg-cream p-2 pl-4 transition-colors",
        state === "ok" && "border-gain",
        state === "err" && "border-loss"
      )}>
        <input
          type="text"
          aria-label="Code promo"
          placeholder="FREEGAIN50"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => { if (e.key === "Enter") void apply(); }}
          className="num min-h-11 min-w-0 flex-1 rounded-lg bg-transparent text-base tracking-widest outline-hidden focus-visible:ring-2 focus-visible:ring-edge placeholder:normal-case placeholder:tracking-normal placeholder:font-sans sm:text-sm"
          maxLength={20}
          disabled={busy}
        />
        <button
          aria-label="Activer le code promo"
          aria-busy={busy}
          onClick={() => void apply()}
          disabled={busy || !code.trim()}
          className={cn(
            "ink-btn shrink-0 px-4 text-xs transition-colors disabled:opacity-40",
            state === "ok" ? "bg-fg-green text-ink" : state === "err" ? "bg-cream text-loss" : "bg-fg-yellow text-ink"
          )}
        >
          {busy ? <Loader2 className="size-3.5 animate-spin" /> : state === "ok" ? <Check className="size-3.5" /> : state === "err" ? <X className="size-3.5" /> : "Activer"}
        </button>
      </div>
    </div>
  );
}
