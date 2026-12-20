import { Link } from "@tanstack/react-router";
import { Headset, Ban } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { clearSessionBackup } from "@/lib/session-backup";
import { Logo } from "./Logo";

/** Un compte banni n'a accès à rien d'autre que cette page et au contact de l'assistance. */
export const isBanned = (status?: string | null) => status === "blocked" || status === "banned";

export function BannedScreen() {
  const logout = async () => {
    try { await clearSessionBackup(); await supabase.auth.signOut(); } catch { /* sans réseau : la page reste affichée */ }
    window.location.href = "/login";
  };
  return (
    <div role="alert" className="fixed inset-0 z-[300] flex flex-col items-center justify-center gap-6 bg-ink px-6 text-center text-cream">
      <Logo size={56} />
      <span className="flex size-20 items-center justify-center rounded-full border-2 border-edge bg-fg-red text-white"><Ban className="size-10" /></span>
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-extrabold">Compte banni</h1>
        <p className="mx-auto max-w-sm text-sm text-cream/80">Votre compte a été banni par l'administration. Vous pouvez écrire à l'assistance : elle seule décide si le compte est rétabli.</p>
      </div>
      <Link to="/assistant" aria-label="Contacter l'assistance" className="flex min-h-14 items-center gap-3 rounded-full border-2 border-edge bg-fg-yellow px-6 text-sm font-extrabold text-ink">
        <Headset className="size-6" />Écrire à l'assistance
      </Link>
      <button onClick={() => void logout()} className="min-h-12 rounded-full border-2 border-cream/40 px-6 text-sm font-bold text-cream">Se déconnecter et utiliser un autre compte</button>
    </div>
  );
}
