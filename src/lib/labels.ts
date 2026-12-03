/** Libellé affiché au joueur pour un crédit reçu du serveur (jamais de mention « administrateur »). */
export function cleanCreditLabel(label: string | null | undefined, kind: string): string {
  const l = (label ?? "").trim();
  if (kind === "refund") return "Retrait refusé (remboursement)";
  if (kind === "welcome") return /admin/i.test(l) || !l ? "Bonus de bienvenue" : l;
  if (kind === "battery") return /admin/i.test(l) || !l ? "Recharge batterie" : l;
  if (/admin/i.test(l) || !l) return "Dépôt";
  return l.replace(/\s*\(net de frais\)\s*$/i, "");
}
