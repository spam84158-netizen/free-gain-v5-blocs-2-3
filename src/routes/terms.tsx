import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/terms")({
  head: () => ({ meta: [
    { title: "Conditions d'utilisation — Free Gain" },
    { name: "description", content: "Conditions générales, confidentialité et jeu responsable sur Free Gain." },
    { property: "og:title", content: "Conditions d'utilisation — Free Gain" },
    { property: "og:description", content: "Règles d'utilisation de la plateforme Free Gain." },
    { property: "og:type", content: "article" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Terms,
});

const sections = [
  ["1. Accès", "Free Gain est réservé aux personnes majeures (18 ans et plus). Un seul compte par personne, numéro de téléphone et compte de paiement à votre nom."],
  ["2. Compte et sécurité", "Vous êtes responsable de la confidentialité de vos identifiants. Une pièce d’identité peut être demandée pour les opérations dépassant les seuils de vérification."],
  ["3. Dépôts et retraits", "Dépôts et retraits par mobile money. Jusqu’à 3 000 F, aucune pièce n’est normalement demandée. Après une tentative supérieure à 3 000 F, l’identité doit être validée avant tout nouveau retrait, y compris un petit montant."],
  ["4. Bonus et cashback", "Les bonus, la roue du jour et le cashback casino sont crédités sur le solde bonus et soumis à des conditions de mise avant retrait. Le quiz foot est un jeu payant (mise dès 300 F) : les gains sont crédités sur le solde de jeu. Les tours casino offerts par la batterie ont une mise prise en charge par la maison, plafonnée à 500 F."],
  ["5. Paris et jeux", "Une mise validée ne peut pas être annulée, sauf cash-out proposé. Les résultats officiels font foi. Les jeux affichent leur taux de retour indicatif."],
  ["6. Jeu responsable", "Fixez des limites de dépôt, de perte et de session depuis votre profil. Une auto-exclusion est possible à tout moment. Jouer comporte des risques."],
  ["7. Données personnelles", "Vos données servent à gérer votre compte, prévenir la fraude et respecter la loi. Vous pouvez demander leur consultation ou suppression à l'assistance."],
  ["8. Communauté", "Respectez les autres joueurs dans les espaces sociaux. Spam, insultes et arnaques entraînent la suspension du compte."],
];

function Terms() {
  const router = useRouter();
  return (
    <div className="fg-content-page p-4">
      <button onClick={() => window.history.length > 1 ? router.history.back() : void router.navigate({ to: "/login" })} className="press mb-3 inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" />Retour</button>
      <h1 className="font-display text-2xl font-semibold">Conditions d'utilisation</h1>
      <div className="mt-4 divide-y rounded-lg border bg-card">
        {sections.map(([t, b]) => <section key={t} className="p-4"><h2 className="font-semibold">{t}</h2><p className="mt-1 text-sm text-muted-foreground">{b}</p></section>)}
      </div>
      <Link to="/faq" className="mt-4 block text-center text-sm text-primary">Questions fréquentes</Link>
    </div>
  );
}
