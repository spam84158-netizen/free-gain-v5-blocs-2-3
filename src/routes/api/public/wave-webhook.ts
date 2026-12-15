import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "crypto";
import { z } from "zod";

const Event = z.object({
  type: z.string(),
  data: z.object({ id: z.string(), amount: z.string(), currency: z.string().optional(), payment_status: z.string().optional() }).passthrough(),
});

export const Route = createFileRoute("/api/public/wave-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["WAVE_WEBHOOK_SECRET"];
        if (!secret) return new Response("not configured", { status: 503 });
        const body = await request.text();
        // Header format: "t=<timestamp>,v1=<hex>[,v1=<hex>]"; signed payload = timestamp + raw body.
        const parts = (request.headers.get("wave-signature") ?? "").split(",");
        const t = parts.find((p) => p.startsWith("t="))?.slice(2) ?? "";
        const sigs = parts.filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
        const expected = Buffer.from(createHmac("sha256", secret).update(t + body).digest("hex"));
        const ok = !!t && sigs.some((s) => { const b = Buffer.from(s); return b.length === expected.length && timingSafeEqual(b, expected); });
        if (!ok || Math.abs(Date.now() / 1000 - Number(t)) > 300) return new Response("Invalid signature", { status: 401 });
        const ev = Event.safeParse(JSON.parse(body));
        if (!ev.success) return new Response("bad payload", { status: 400 });
        if (ev.data.type === "checkout.session.completed" && ev.data.data.payment_status === "succeeded") {
          const { supabaseAdminClient } = await import("@/lib/supabase-admin.server");
          const supabaseAdmin = supabaseAdminClient();
          const { error } = await supabaseAdmin.rpc("wave_confirm_deposit", { _session: ev.data.data.id, _amount: Math.round(Number(ev.data.data.amount)) });
          if (error) { console.error("wave confirm", error.message); return new Response("retry", { status: 500 }); }
        }
        return new Response("ok");
      },
    },
  },
});
