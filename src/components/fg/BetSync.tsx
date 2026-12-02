import { useEffect } from "react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { useStore } from "@/lib/store";
import { db } from "@/lib/db";

/** Adds to the player's balance the coupons an admin paid in advance or refunded, then marks them credited. */
export function BetSync() {
  const { session } = useAuth();
  const { bets, settle } = useStore();
  const uid = session?.user.id;
  useEffect(() => {
    if (!uid) return;
    let stop = false;
    const run = async () => {
      const { data } = await db.from("bets").select("id,status,payout").eq("user_id", uid).eq("credited", false);
      for (const r of (data ?? []) as { id: string; status: "won" | "refunded"; payout: number }[]) {
        if (stop) return;
        const { error } = await db.rpc("mark_bet_credited", { _id: r.id });
        if (error) continue;
        const local = bets.find((b) => b.id === r.id);
        if (local && local.status !== "open") continue;
        settle(r.id, r.status, r.payout);
        toast.success(r.status === "won" ? "Coupon payé !" : "Mise remboursée", { description: `Coupon ${r.id}` });
      }
    };
    void run();
    const t = setInterval(run, 30_000);
    return () => { stop = true; clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);
  return null;
}
