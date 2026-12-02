import { supabase } from "@/integrations/supabase/client";
import { db } from "./db";

export type RoundEvent = { t: number; e: string; v?: number };
/** Store a finished round exactly as the game engine produced it (signed-in players only). */
export async function recordRound(r: { game: string; startedAt: number; stakes: number[]; odds?: number; multiplier?: number; result: string; payout: number; events?: RoundEvent[] }) {
  const { data } = await supabase.auth.getSession();
  const uid = data.session?.user.id;
  if (!uid) return;
  await db.from("game_rounds").insert({
    user_id: uid, game: r.game, started_at: new Date(r.startedAt).toISOString(), stakes: r.stakes,
    odds: r.odds ?? null, multiplier: r.multiplier ?? null, result: r.result, payout: Math.max(0, Math.floor(r.payout)), events: r.events ?? [],
  });
}
