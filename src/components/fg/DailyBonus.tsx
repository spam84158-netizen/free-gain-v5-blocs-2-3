import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { CalendarCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useStore } from "@/lib/store";
import { DAILY_BONUS } from "@/lib/rules";
import { fmtF } from "@/lib/format";

/** +500 F once per day, enforced by the server (claim_daily). */
export function DailyBonus() {
  const { session } = useAuth();
  const { credit, hasDeposit, deposited } = useStore();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const claim = async () => {
    if (!hasDeposit && deposited <= 0) { toast.error("Rechargez d'abord", { description: "Le bonus quotidien s'active après votre première recharge validée." }); return; }
    setBusy(true);
    const { data, error } = await supabase.rpc("claim_daily");
    setBusy(false);
    if (error) { toast.error("Réessayez dans un instant."); return; }
    setDone(true);
    if ((data ?? 0) > 0) { credit(data as number, "Bonus quotidien", "bonus"); toast.success(`+${fmtF(data as number)} ajoutés à votre solde bonus`); }
    else toast("Déjà récupéré aujourd'hui. Revenez demain !");
  };
  return (
    <div className="ink-card mx-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-fg-yellow text-ink" style={{ boxShadow: "0 3px 0 var(--edge-shadow)" }}>
        <CalendarCheck className="size-5" strokeWidth={2.2} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="font-display text-[15px] font-extrabold leading-tight">Bonus quotidien {fmtF(DAILY_BONUS)}</div>
        <div className="mt-0.5 text-xs leading-relaxed text-muted-foreground">Une fois par jour, crédité sur votre solde bonus, après une 1re recharge</div>
      </div>
      {session ? (
        <button onClick={claim} disabled={busy || done} className="ink-btn shrink-0 bg-fg-green text-ink text-xs">
          {busy ? <Loader2 className="size-3.5 animate-spin" /> : done ? "Récupéré" : "Récupérer"}
        </button>
      ) : <Link to="/login" className="ink-btn shrink-0 bg-card text-foreground text-xs">Se connecter</Link>}
    </div>
  );
}
