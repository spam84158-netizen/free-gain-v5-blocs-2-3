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
    <div className={cn("space-y-2", className)}>
      <div className="eyebrow flex items-center gap-1.5"><Tag className="size-3" />Code promo</div>
      <div className={cn(
        "flex h-11 items-center gap-2 rounded-xl border bg-card px-3 transition-colors",
        state === "ok" && "border-gain",
        state === "err" && "border-loss"
      )}>
        <input
          type="text"
          placeholder="FREEGAIN50"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => { if (e.key === "Enter") void apply(); }}
          className="min-w-0 flex-1 bg-transparent text-sm font-mono tracking-widest outline-hidden placeholder:normal-case placeholder:tracking-normal placeholder:font-sans"
          maxLength={20}
          disabled={busy}
        />
        <button
          onClick={() => void apply()}
          disabled={busy || !code.trim()}
          className={cn(
            "press shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-40",
            state === "ok" ? "bg-gain/20 text-gain" : state === "err" ? "bg-loss/20 text-loss" : "bg-primary/20 text-primary"
          )}
        >
          {busy ? <Loader2 className="size-3.5 animate-spin" /> : state === "ok" ? <Check className="size-3.5" /> : state === "err" ? <X className="size-3.5" /> : "Activer"}
        </button>
      </div>
    </div>
  );
}
