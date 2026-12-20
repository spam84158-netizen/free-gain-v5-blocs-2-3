import { useEffect } from "react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { clearPendingRef, pendingRef } from "@/lib/site";

/** Après la connexion, demande au serveur de rattacher le compte au parrain dont le lien a été ouvert. */
export function RefClaim() {
  const { session } = useAuth();
  const uid = session?.user.id;
  useEffect(() => {
    const code = pendingRef();
    if (!uid || !code) return;
    void db.rpc("claim_referral", { _code: code }).then(({ data, error }) => {
      // Fonction absente ou réseau coupé : on garde le code pour réessayer à la prochaine ouverture.
      if (error) return;
      clearPendingRef();
      if (data === "ok") toast.success("Parrainage enregistré", { description: "Votre compte est rattaché à votre parrain." });
    });
  }, [uid]);
  return null;
}
