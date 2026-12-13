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
    <div className="fg-content-page p-4">
      <button onClick={() => window.history.length > 1 ? router.history.back() : void router.navigate({ to: "/login" })} className="press mb-3 inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" />Retour</button>
      <h1 className="font-display text-2xl font-semibold">Questions fréquentes</h1>
      <div className="mt-4 divide-y rounded-lg border bg-card">
        {faq.map(([q, a]) => (
          <details key={q} className="group p-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-medium">{q}<ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" /></summary>
            <p className="mt-2 text-sm text-muted-foreground">{a}</p>
          </details>
        ))}
      </div>
      <Link to="/terms" className="mt-4 block text-center text-sm text-primary">Conditions d'utilisation</Link>
      <Link to="/privacy-policy" className="mt-2 block text-center text-sm text-primary">Politique de confidentialité</Link>
    </div>
  );
}
