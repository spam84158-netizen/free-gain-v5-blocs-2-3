import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { ChevronDown } from "lucide-react";

export const Route = createFileRoute("/faq")({
  head: () => ({ meta: [
    { title: "FAQ — Free Gain" },
    { name: "description", content: "Réponses sur les dépôts, retraits, bonus, cashback et paris Free Gain." },
    { property: "og:title", content: "FAQ — Free Gain" },
    { property: "og:description", content: "Toutes les réponses sur Free Gain." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Faq,
});

const faq = [
  ["Comment déposer ?", "Portefeuille → Déposer. Choisissez Orange Money, MTN, Moov, Wave, Visa, Mastercard ou un portefeuille électronique. Minimum 1 000 F, avec capture d'écran du paiement."],
  ["À partir de combien puis-je retirer ?", "Dès 1 000 F, sur un moyen de paiement à votre nom et après avoir rempli la condition de mise. Jusqu’à 3 000 F, aucune pièce n’est normalement demandée. Si vous tentez un retrait supérieur à 3 000 F, votre identité devra être validée avant tout autre retrait, même un petit montant."],
  ["C'est quoi le cashback casino ?", "Chaque jeu rembourse 50 % à 80 % de vos pertes nettes en bonus. Le taux est affiché sur chaque jeu ; touchez « Récupérer » dans le jeu."],
  ["Qu'est-ce que la roue du jour ?", "Un tour gratuit par jour, de 50 à 1 000 F de bonus. Les recharges de batterie (dépôt dès 500 F) offrent des tours bonus en plus. Le quiz foot est payant : mise dès 300 F, 5 questions de 10 secondes, chaque bonne réponse multiplie le gain par la côte de la question."],
  ["Où trouver mes coupons ?", "Profil → Mes paris : coupons en cours avec cash-out, et coupons réglés."],
  ["Comment fonctionne le parrainage ?", "Partagez votre code. Vous recevez 1 000 F pour chaque ami vérifié qui dépose."],
  ["Comment me connecter ?", "Avec Google, Apple, Facebook ou votre numéro de téléphone."],
  ["Je pense jouer trop, que faire ?", "Profil → Jeu responsable : limites, pause et auto-exclusion."],
];

function Faq() {
  const router = useRouter();
  return (
    <div className="fg-content-page fg-stagger mx-auto max-w-3xl space-y-6 px-4 pb-12 pt-5 sm:px-6">
      <button onClick={() => window.history.length > 1 ? router.history.back() : void router.navigate({ to: "/login" })} className="ink-btn inline-flex min-h-11 bg-cream px-4 text-sm text-ink"><ArrowLeft className="size-3.5" />Retour</button>
      <header className="rounded-[26px] border-2 border-edge bg-fg-yellow p-5 text-ink sm:p-7" style={{ boxShadow: "0 5px 0 var(--edge-shadow)" }}>
        <div className="eyebrow mb-3">Centre d’aide</div>
      <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight">Questions fréquentes</h1>
      </header>
      <div className="space-y-4">
        {faq.map(([q, a]) => (
          <details key={q} className="ink-card group overflow-hidden">
            <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 p-5 font-display font-bold outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-edge [&::-webkit-details-marker]:hidden">{q}<ChevronDown className="size-6 shrink-0 rounded-full border-2 border-edge bg-fg-yellow p-0.5 text-ink transition-transform duration-200 motion-reduce:transition-none group-open:rotate-180" /></summary>
            <p className="border-t-2 border-edge bg-cream px-5 py-5 text-sm leading-relaxed text-muted-foreground">{a}</p>
          </details>
        ))}
      </div>
      <Link to="/terms" className="ink-btn flex w-full bg-cream text-center text-sm text-ink">Conditions d'utilisation</Link>
      <Link to="/privacy-policy" className="ink-btn flex w-full bg-cream text-center text-sm text-ink">Politique de confidentialité</Link>
    </div>
  );
}
