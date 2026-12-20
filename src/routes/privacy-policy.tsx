import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/privacy-policy")({
  head: () => ({ meta: [
    { title: "Politique de confidentialité — Christmas Free Gain" },
    { name: "description", content: "Comment Christmas Free Gain collecte, utilise et protège vos données personnelles." },
    { property: "og:title", content: "Politique de confidentialité — Christmas Free Gain" },
    { property: "og:description", content: "Données collectées, finalités, sécurité et vos droits sur Christmas Free Gain." },
    { property: "og:type", content: "article" },
  ] }),
  component: Privacy,
});

const sections: [string, string][] = [
  ["1. Qui sommes-nous", "Christmas Free Gain est une plateforme de paris sportifs et de jeux de casino en ligne, réservée aux personnes de 18 ans et plus. Cette politique explique quelles données nous collectons et pourquoi."],
  ["2. Données de compte", "Lors de l'inscription : adresse e-mail, mot de passe (stocké chiffré), nom affiché, et le cas échéant les informations transmises par Google ou Apple si vous vous connectez avec eux."],
  ["3. Paiements Mobile Money", "Pour les dépôts et retraits (Wave, MTN, Orange, Moov) : numéro de téléphone, réseau, montant, référence de transaction et capture de preuve de paiement. Nous ne conservons jamais votre code secret Mobile Money."],
  ["4. Vérification d'identité (KYC)", "Pour un retrait supérieur à 3 000 F, une pièce d'identité peut être demandée. Elle sert uniquement à vérifier que le compte vous appartient et à prévenir la fraude ; seul l'administrateur y a accès."],
  ["5. Activité de jeu", "Nous enregistrons vos coupons, mises, gains, parties de casino, bonus et historique du portefeuille afin de calculer votre solde, régler les paris et respecter le jeu responsable."],
  ["6. Assistant et parrainage", "Les questions posées à l'assistant peuvent être traitées par un service d'intelligence artificielle pour vous répondre. Le code de parrainage relie votre compte à celui qui vous a invité."],
  ["7. Finalités", "Gérer votre compte, traiter les paiements, régler les paris, lutter contre la fraude et le blanchiment, améliorer le service et respecter nos obligations légales. Pas de publicité ciblée et aucune revente de vos données."],
  ["8. Partage", "Vos données sont partagées seulement avec les prestataires nécessaires au service (hébergement, base de données, opérateurs de paiement) ou avec les autorités lorsque la loi l'exige."],
  ["9. Sécurité et conservation", "Connexions chiffrées, accès restreint par compte, preuves de paiement et pièces d'identité accessibles uniquement à l'administrateur. Les données sont conservées tant que le compte est actif, puis le temps exigé par la loi."],
  ["10. Stockage sur l'appareil", "À votre première visite, le site vous demande d'accepter l'utilisation des cookies (votre choix est gardé sur l'appareil). Les cookies essentiels, nécessaires pour rester connecté, restent actifs dans tous les cas. Le site garde sur votre téléphone votre session de connexion et vos préférences (thème, ticket en cours). Vous pouvez les effacer en vous déconnectant ou en vidant les données du navigateur."],
  ["11. Vos droits", "Vous pouvez demander l'accès, la correction ou la suppression de vos données, ou la fermeture de votre compte, via l'assistance dans l'application."],
  ["12. Modifications", "Cette politique peut évoluer ; la version en vigueur est toujours publiée sur cette page. Dernière mise à jour : décembre 2026."],
];

function Privacy() {
  const router = useRouter();
  return (
    <div className="fg-content-page fg-stagger mx-auto max-w-3xl space-y-6 px-4 pb-12 pt-5 sm:px-6">
      <button onClick={() => window.history.length > 1 ? router.history.back() : void router.navigate({ to: "/login" })} className="ink-btn inline-flex min-h-11 bg-cream px-4 text-sm text-ink"><ArrowLeft className="size-3.5" />Retour</button>
      <header className="rounded-[26px] border-2 border-edge bg-fg-yellow p-5 text-ink sm:p-7" style={{ boxShadow: "0 5px 0 var(--edge-shadow)" }}>
        <div className="eyebrow mb-3">Vos données, vos droits</div>
      <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight">Politique de confidentialité</h1>
      </header>
      <nav aria-label="Sommaire" className="ink-card p-5 sm:p-6">
        <div className="eyebrow mb-3">Sommaire</div>
        <ol className="grid gap-1 sm:grid-cols-2">
          {sections.map(([title], index) => (
            <li key={title}><a href={`#section-${index + 1}`} className="flex min-h-11 items-center rounded-xl px-3 py-2 text-sm font-semibold underline decoration-ink/30 underline-offset-4 hover:bg-fg-yellow focus-visible:outline-2 focus-visible:outline-edge">{title}</a></li>
          ))}
        </ol>
      </nav>
      <div className="space-y-5">
        {sections.map(([t, b], index) => (
          <section key={t} id={`section-${index + 1}`} className="ink-card scroll-mt-24 p-5 sm:p-7">
            <div className="eyebrow mb-3">Christmas Free Gain · <span className="num">{String(index + 1).padStart(2, "0")}</span></div>
            <h2 className="font-display text-xl font-extrabold tracking-tight">{t}</h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">{b}</p>
          </section>
        ))}
      </div>
      <Link to="/terms" className="ink-btn flex w-full bg-cream text-center text-sm text-ink">Conditions d'utilisation</Link>
    </div>
  );
}
