import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/privacy-policy")({
  head: () => ({ meta: [
    { title: "Politique de confidentialité — Free Gain" },
    { name: "description", content: "Comment Free Gain collecte, utilise et protège vos données personnelles." },
    { property: "og:title", content: "Politique de confidentialité — Free Gain" },
    { property: "og:description", content: "Données collectées, finalités, sécurité et vos droits sur Free Gain." },
    { property: "og:type", content: "article" },
  ] }),
  component: Privacy,
});

const sections: [string, string][] = [
  ["1. Qui sommes-nous", "Free Gain est une plateforme de paris sportifs et de jeux de casino en ligne, réservée aux personnes de 18 ans et plus. Cette politique explique quelles données nous collectons et pourquoi."],
  ["2. Données de compte", "Lors de l'inscription : adresse e-mail, mot de passe (stocké chiffré), nom affiché, et le cas échéant les informations transmises par Google ou Apple si vous vous connectez avec eux."],
  ["3. Paiements Mobile Money", "Pour les dépôts et retraits (Wave, MTN, Orange, Moov) : numéro de téléphone, réseau, montant, référence de transaction et capture de preuve de paiement. Nous ne conservons jamais votre code secret Mobile Money."],
  ["4. Vérification d'identité (KYC)", "Pour un retrait supérieur à 3 000 F, une pièce d'identité peut être demandée. Elle sert uniquement à vérifier que le compte vous appartient et à prévenir la fraude ; seul l'administrateur y a accès."],
  ["5. Activité de jeu", "Nous enregistrons vos coupons, mises, gains, parties de casino, bonus et historique du portefeuille afin de calculer votre solde, régler les paris et respecter le jeu responsable."],
  ["6. Assistant et parrainage", "Les questions posées à l'assistant peuvent être traitées par un service d'intelligence artificielle pour vous répondre. Le code de parrainage relie votre compte à celui qui vous a invité."],
  ["7. Finalités", "Gérer votre compte, traiter les paiements, régler les paris, lutter contre la fraude et le blanchiment, améliorer le service et respecter nos obligations légales. Pas de publicité ciblée et aucune revente de vos données."],
  ["8. Partage", "Vos données sont partagées seulement avec les prestataires nécessaires au service (hébergement, base de données, opérateurs de paiement) ou avec les autorités lorsque la loi l'exige."],
  ["9. Sécurité et conservation", "Connexions chiffrées, accès restreint par compte, preuves de paiement et pièces d'identité accessibles uniquement à l'administrateur. Les données sont conservées tant que le compte est actif, puis le temps exigé par la loi."],
  ["10. Stockage sur l'appareil", "Le site garde sur votre téléphone votre session de connexion et vos préférences (thème, ticket en cours). Vous pouvez les effacer en vous déconnectant ou en vidant les données du navigateur."],
  ["11. Vos droits", "Vous pouvez demander l'accès, la correction ou la suppression de vos données, ou la fermeture de votre compte, via l'assistance dans l'application."],
  ["12. Modifications", "Cette politique peut évoluer ; la version en vigueur est toujours publiée sur cette page. Dernière mise à jour : décembre 2026."],
];

function Privacy() {
  const router = useRouter();
  return (
    <div className="fg-content-page p-4">
      <button onClick={() => window.history.length > 1 ? router.history.back() : void router.navigate({ to: "/login" })} className="press mb-3 inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" />Retour</button>
      <h1 className="font-display text-2xl font-semibold">Politique de confidentialité</h1>
      <div className="mt-4 divide-y rounded-lg border bg-card">
        {sections.map(([t, b]) => <section key={t} className="p-4"><h2 className="font-semibold">{t}</h2><p className="mt-1 text-sm text-muted-foreground">{b}</p></section>)}
      </div>
      <Link to="/terms" className="mt-4 block text-center text-sm text-primary">Conditions d'utilisation</Link>
    </div>
  );
}
