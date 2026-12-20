import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { keyedFetch, supabaseServerEnv } from "@/lib/supabase-env.server";
import { sendTelegramPhoto } from "@/lib/telegram.server";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });
const clean = (v: FormDataEntryValue | null, max: number) => String(v ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, max);

// Envoie dans le groupe Telegram des notifications la capture du compte d'un joueur dont le dépôt vient d'être crédité.
// Réservé aux administrateurs. Le serveur relit le dépôt : rien n'est envoyé s'il n'est pas « approved » (compte réellement crédité).
export const Route = createFileRoute("/api/admin/capture-telegram")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const env = supabaseServerEnv();
        const token = (request.headers.get("authorization") ?? "").replace(/^Bearer /, "");
        if (!env || !token) return json({ ok: false, reason: "requete-incomplete" }, 400);
        const asUser = createClient(env.url, env.key, { global: { fetch: keyedFetch(env.key), headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
        const { data: u } = await asUser.auth.getUser(token);
        if (!u?.user) return json({ ok: false, reason: "non-connecte" }, 401);
        const { data: isAdmin } = await asUser.rpc("is_admin", { _user_id: u.user.id });
        if (!isAdmin) return json({ ok: false, reason: "reserve-admin" }, 403);

        let form: FormData;
        try { form = await request.formData(); } catch { return json({ ok: false, reason: "formulaire-illisible" }, 400); }
        const image = form.get("image");
        const depositId = clean(form.get("depositId"), 64);
        if (!(image instanceof Blob) || image.size < 100 || image.size > 5_000_000 || !depositId) return json({ ok: false, reason: "image-invalide" }, 400);

        // Le compte a-t-il bien reçu le dépôt ? Le serveur le vérifie lui-même.
        const { data: dep } = await asUser.from("deposits").select("id,status,amount,net").eq("id", depositId).maybeSingle();
        if (!dep) return json({ ok: false, reason: "depot-introuvable" });
        if (dep.status !== "approved") return json({ ok: false, reason: "depot-non-credite" });

        const name = clean(form.get("name"), 80) || "Joueur";
        const email = clean(form.get("email"), 120) || "e-mail inconnu";
        const amount = clean(form.get("amount"), 30);
        const net = clean(form.get("net"), 30);
        const balance = clean(form.get("balance"), 30);
        const caption = [
          "✅ Dépôt crédité sur le compte",
          `👤 Nom : ${name}`,
          `📧 E-mail : ${email}`,
          amount ? `💰 Envoyé : ${amount}` : "",
          net ? `➕ Crédité : ${net}` : "",
          balance ? `🏦 Solde après dépôt : ${balance}` : "",
          `🧾 Dépôt n° ${depositId.slice(0, 8)}`,
        ].filter(Boolean).join("\n");
        const r = await sendTelegramPhoto(image, `compte-${depositId.slice(0, 8)}.png`, caption);
        if (!r.ok) console.error("[capture] Telegram :", r.reason);
        return json({ ok: r.ok, ...(r.ok ? {} : { reason: r.reason }) });
      },
    },
  },
});
