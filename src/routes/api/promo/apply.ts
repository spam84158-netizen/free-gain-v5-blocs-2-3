import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

export const Route = createFileRoute("/api/promo/apply")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const json = await request.json() as { code?: string; userId?: string };
        const { code, userId } = json;
        if (!code || !userId) return resp({ ok: false, error: "Paramètres manquants." });

        const supabase = createClient(
          process.env["SUPABASE_URL"]!,
          process.env["SUPABASE_SERVICE_ROLE_KEY"] ?? process.env["SUPABASE_PUBLISHABLE_KEY"]!
        );

        // Chercher le code (insensible à la casse)
        const { data: promo, error } = await supabase
          .from("promo_codes")
          .select("*")
          .eq("code", code.toUpperCase())
          .eq("active", true)
          .maybeSingle();

        if (error || !promo) return resp({ ok: false, error: "Code promo invalide ou expiré." });

        // Vérifier expiration
        if (promo.expires_at && new Date(promo.expires_at) < new Date()) {
          return resp({ ok: false, error: "Ce code promo a expiré." });
        }

        // Vérifier max utilisations
        if (promo.max_uses !== null && promo.uses >= promo.max_uses) {
          return resp({ ok: false, error: "Ce code promo a atteint sa limite d'utilisation." });
        }

        // Vérifier si l'utilisateur a déjà utilisé ce code
        const { data: used } = await supabase
          .from("promo_uses")
          .select("id")
          .eq("promo_id", promo.id)
          .eq("user_id", userId)
          .maybeSingle();

        if (used) return resp({ ok: false, error: "Vous avez déjà utilisé ce code promo." });

        // Calculer le montant
        const amount = promo.kind === "cashback"
          ? Math.round(promo.amount) // % — calculé sur la prochaine mise côté jeu
          : Math.round(promo.amount);

        // Enregistrer l'utilisation
        await supabase.from("promo_uses").insert({ promo_id: promo.id, user_id: userId });
        await supabase.from("promo_codes").update({ uses: promo.uses + 1 }).eq("id", promo.id);

        // Créditer le bonus directement si kind = bonus
        if (promo.kind === "bonus" || promo.kind === "freespin") {
          await supabase.from("transactions").insert({
            user_id: userId,
            kind: "bonus",
            amount,
            status: "confirmed",
            note: `Code promo ${code}`,
          });
          await supabase.rpc("add_bonus", { p_user: userId, p_amount: amount });
        }

        // Enregistrer notif admin
        await supabase.from("admin_notifications").insert({
          kind: "promo",
          user_id: userId,
          amount,
          message: `Code promo "${code}" utilisé — ${promo.kind} ${amount} F`,
        });

        const messages: Record<string, string> = {
          bonus: `Bonus de ${amount} F crédité sur votre compte !`,
          freespin: `${amount} tours gratuits activés !`,
          cashback: `Cashback de ${amount} % activé sur votre prochaine mise.`,
          partner: `Code partenaire validé — ${amount} F de bienvenue !`,
        };

        return resp({ ok: true, kind: promo.kind, amount, message: messages[promo.kind] ?? "Code activé !" });
      },
    },
  },
});

function resp(data: object) {
  return new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json" } });
}
