import { useEffect } from "react";
import { useAuth } from "@/lib/auth";

const OWNER = "fg-owner";
const KEYS = ["freegain:v1", "fg-numbers", "fg-my-number"];

/** Si un autre compte se connecte sur le même appareil, on efface les données locales de l'ancien (solde, numéros). */
export function AccountScope() {
  const { session } = useAuth();
  const id = session?.user.id;
  useEffect(() => {
    if (!id) return;
    try {
      const owner = localStorage.getItem(OWNER);
      if (owner && owner !== id) {
        KEYS.forEach((k) => localStorage.removeItem(k));
        localStorage.setItem(OWNER, id);
        window.location.reload();
        return;
      }
      if (!owner) localStorage.setItem(OWNER, id);
    } catch { /* ignore */ }
  }, [id]);
  return null;
}
