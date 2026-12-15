/**
 * Système de codes promo — appels serveur sécurisés.
 * Les codes sont vérifiés et appliqués côté serveur uniquement.
 */

import { supabase } from "@/lib/supabase/client";

export type PromoCode = {
  id: string;
  code: string;
  kind: "bonus" | "freespin" | "cashback" | "partner";
  amount: number;        // montant en FCFA ou % selon kind
  max_uses: number | null;
  uses: number;
  expires_at: string | null;
  min_deposit: number;   // dépôt minimum requis pour activer
  active: boolean;
  partner_id: string | null;
  created_at: string;
};

export type PromoResult =
  | { ok: true; kind: PromoCode["kind"]; amount: number; message: string }
  | { ok: false; error: string };

/** Valider et appliquer un code promo (appel serveur) */
export async function applyPromoCode(code: string, userId: string): Promise<PromoResult> {
  void userId; // le serveur identifie le joueur par sa session, pas par cet identifiant
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return { ok: false, error: "Connectez-vous pour utiliser un code promo." };
  const res = await fetch("/api/promo/apply", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ code: code.trim().toUpperCase() }),
  });
  if (!res.ok) return { ok: false, error: "Erreur réseau, réessayez." };
  return res.json() as Promise<PromoResult>;
}
