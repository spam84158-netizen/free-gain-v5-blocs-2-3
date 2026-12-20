import { Link } from "@tanstack/react-router";
import { Cookie, ShieldCheck } from "lucide-react";
import { Logo } from "./Logo";
import { saveCookieChoice, type CookieChoice } from "@/lib/cookie-consent";

/** Écran plein page affiché à la toute première visite, avant la connexion. */
export function CookieConsent({ onDone }: { onDone: (c: CookieChoice) => void }) {
  const pick = (c: CookieChoice) => { saveCookieChoice(c); onDone(c); };
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="fg-cookie-title" className="fixed inset-0 z-[200] flex items-end justify-center bg-ink/80 p-4 sm:items-center">
      <div className="ink-card w-full max-w-md space-y-4 bg-cream p-5 text-ink" style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))" }}>
        <div className="flex items-center gap-3"><Logo size={40} /><Cookie className="size-6" aria-hidden /></div>
        <h1 id="fg-cookie-title" className="font-display text-2xl font-extrabold leading-tight">Cookies et stockage</h1>
        <p className="text-sm leading-relaxed">Christmas Free Gain garde sur votre téléphone votre connexion, votre thème et votre coupon en cours, pour que vous restiez connecté. Acceptez-vous l'utilisation des cookies pour continuer vers la connexion ?</p>
        <p className="flex items-start gap-2 text-xs text-ink/70"><ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />Les cookies essentiels (connexion) sont toujours actifs. Détails dans la <Link to="/privacy-policy" className="font-bold underline">politique de confidentialité</Link>.</p>
        <div className="flex flex-col gap-2">
          <button type="button" autoFocus onClick={() => pick("all")} className="ink-btn min-h-12 w-full bg-fg-yellow text-ink">Accepter et continuer</button>
          <button type="button" onClick={() => pick("essential")} className="press min-h-12 w-full rounded-full border-2 border-edge bg-card text-sm font-bold text-foreground">Essentiels uniquement</button>
        </div>
      </div>
    </div>
  );
}
