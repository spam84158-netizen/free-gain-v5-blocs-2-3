import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "./user-auth-middleware";
import { MIN_DEPOSIT } from "./rules";

/** Starts a Wave Business checkout: the player confirms in the Wave app and the money lands on the merchant account. */
export const startWaveCheckout = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .inputValidator((d) => z.object({ amount: z.number().int().min(MIN_DEPOSIT).max(5_000_000), phone: z.string().max(20), origin: z.string().url() }).parse(d))
  .handler(async ({ data, context }) => {
    const key = process.env["WAVE_API_KEY"];
    if (!key) return { error: "not_configured" as const, url: null };
    const { supabaseAdminClient } = await import("./supabase-admin.server");
    const supabaseAdmin = supabaseAdminClient();
    const back = `${data.origin}/wallet`;
    const r = await fetch("https://api.wave.com/v1/checkout/sessions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ amount: String(data.amount), currency: "XOF", success_url: `${back}?wave=ok`, error_url: `${back}?wave=error` }),
    });
    if (!r.ok) { console.error("wave checkout", r.status, await r.text()); return { error: "provider" as const, url: null }; }
    const s = (await r.json()) as { id: string; wave_launch_url: string };
    const { error } = await supabaseAdmin.from("deposits").insert({
      user_id: context.userId, amount: data.amount, method: "Wave", account: data.phone,
      provider_session: s.id, reference: s.id, status: "pending",
    });
    if (error) { console.error("wave deposit insert", error.message); return { error: "provider" as const, url: null }; }
    return { error: null, url: s.wave_launch_url };
  });
