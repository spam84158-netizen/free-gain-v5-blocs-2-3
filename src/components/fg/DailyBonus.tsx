import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CalendarCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { useAuth } from "@/lib/auth";
import { useStore } from "@/lib/store";
import { DAILY_BONUS, DAILY_EVERY_DAYS } from "@/lib/rules";
import { fmtF } from "@/lib/format";

/** +500 F une seule fois tous les 3 jours, contrôlé par la base (claim_daily / daily_status). */
export function DailyBonus() {
  const { session } = useAuth();
  const { credit, hasDeposit, deposited } = useStore();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [wait, setWait] = useState(0);
  // À chaque retour dans l'application, on demande à la base si le bonus est de nouveau disponible.
  useEffect(() => {
    if (!session) return;
    void supabase.rpc("daily_status").then(({ data }) => { const n = Number(data); if (Number.isFinite(n) && n > 0) { setWait(n); setDone(true); } });
  }, [session]);
  const claim = async () => {
    if (!hasDeposit && deposited <= 0) { toast.error("Rechargez d'abord", { description: "Le bonus quotidien s'active après votre première recharge validée." }); return; }
    setBusy(true);
    const { data, error } = await supabase.rpc("claim_daily");
    setBusy(false);
    if (error) { toast.error("Réessayez dans un instant."); return; }
    setDone(true);
    if ((data ?? 0) > 0) { credit(data as number, "Bonus quotidien", "bonus"); toast.success(`+${fmtF(data as number)} ajoutés à votre solde bonus`); }
    else toast(`Bonus déjà récupéré. Disponible tous les ${DAILY_EVERY_DAYS} jours.`);
  };
  return (
    <div className="ink-card mx-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-fg-yellow text-ink" style={{ boxShadow: "0 3px 0 var(--edge-shadow)" }}>
        <CalendarCheck className="size-5" strokeWidth={2.2} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="font-display text-[15px] font-extrabold leading-tight">Bonus quotidien {fmtF(DAILY_BONUS)}</div>
        <div className="mt-0.5 text-xs leading-relaxed text-muted-foreground">Une seule fois tous les 3 jours, crédité sur votre solde bonus, après une 1re recharge</div>
      </div>
      {session ? (
        <button onClick={claim} disabled={busy || done} className="ink-btn shrink-0 bg-fg-green text-ink text-xs">
          {busy ? <Loader2 className="size-3.5 animate-spin" /> : done ? (wait > 0 ? `Dans ${wait} j` : "Récupéré") : "Récupérer"}
        </button>
      ) : <Link to="/login" className="ink-btn shrink-0 bg-card text-foreground text-xs">Se connecter</Link>}
    </div>
  );
}
