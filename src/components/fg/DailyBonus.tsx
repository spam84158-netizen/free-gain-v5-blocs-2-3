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
    <div className="mx-4 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border-2 bg-card p-4 sm:flex">
      <span className="bg-grad-gold flex size-11 shrink-0 items-center justify-center rounded-xl"><CalendarCheck className="size-5" /></span>
      <div className="min-w-0 flex-1"><div className="text-sm font-semibold">Bonus quotidien {fmtF(DAILY_BONUS)}</div><div className="mt-1 text-xs leading-relaxed text-muted-foreground">Une fois par jour, crédité sur votre solde bonus, après une 1re recharge</div></div>
      {session ? (
        <button onClick={claim} disabled={busy || done} className="press bg-grad-primary col-span-2 flex min-h-11 justify-center shrink-0 items-center gap-1 rounded-full px-4 text-xs font-bold disabled:opacity-50">{busy ? <Loader2 className="size-3.5 animate-spin" /> : done ? "Récupéré" : "Récupérer"}</button>
      ) : <Link to="/login" className="press shrink-0 rounded-full border px-3 py-2 text-xs font-semibold">Se connecter</Link>}
    </div>
  );
}
