/**
 * Système de codes promo — appels serveur sécurisés.
 * Les codes sont vérifiés et appliqués côté serveur uniquement.
 */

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
  const res = await fetch("/api/promo/apply", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code: code.trim().toUpperCase(), userId }),
  });
  if (!res.ok) return { ok: false, error: "Erreur réseau, réessayez." };
  return res.json() as Promise<PromoResult>;
}
