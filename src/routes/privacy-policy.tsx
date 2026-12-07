import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft, ShieldCheck, Lock, Eye, FileText,
  PhoneCall, CheckCircle2
} from "lucide-react";

export const Route = createFileRoute("/privacy-policy")({
  head: () => ({
    meta: [
      { title: "Politique de confidentialité — Free Gain" },
      {
        name: "description",
        content: "Politique de confidentialité et protection des données personnelles sur Free Gain."
      },
      { property: "og:title", content: "Politique de confidentialité — Free Gain" },
      {
        property: "og:description",
        content: "Protection et traitement de vos données personnelles sur Free Gain."
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PrivacyPolicy,
});

const sections = [
  {
    icon: ShieldCheck,
    title: "1. Responsable du traitement",
    body: "Free Gain traite les données personnelles nécessaires au fonctionnement de la plateforme et à la gestion des comptes.",
  },
  {
    icon: FileText,
    title: "2. Données collectées",
    body: "Les informations peuvent inclure le numéro de téléphone, l'adresse email, l'historique des transactions, les coupons de paris et l'activité sur la plateforme.",
  },
  {
    icon: Lock,
    title: "3. Paiements Mobile Money",
    body: "Les paiements sont traités par les services Mobile Money proposés sur la plateforme. Free Gain ne doit jamais demander vos codes PIN ou mots de passe bancaires.",
  },
  {
    icon: CheckCircle2,
    title: "4. Vérification d'identité",
    body: "Une vérification d'identité peut être demandée lorsque cela est nécessaire pour sécuriser un compte, traiter un retrait ou respecter les obligations applicables.",
  },
  {
    icon: Eye,
    title: "5. Utilisation des données",
    body: "Les données servent à gérer les comptes, suivre les transactions, prévenir les abus et assurer le support client. Elles ne sont pas destinées à être vendues à des tiers publicitaires.",
  },
  {
    icon: Lock,
    title: "6. Sécurité et conservation",
    body: "Les connexions doivent être protégées par HTTPS. Les données sont conservées pendant la durée nécessaire au fonctionnement du service et aux obligations légales applicables.",
  },
  {
    icon: PhoneCall,
    title: "7. Vos droits et contact",
    body: "Vous pouvez demander l'accès, la rectification ou la suppression de vos données, sous réserve des obligations légales de conservation. Contactez l'assistance pour toute demande.",
  },
];

function PrivacyPolicy() {
  return (
    <div className="mx-auto max-w-2xl p-4 pb-12">
      <button
        onClick={() =>
          window.history.length > 1
            ? window.history.back()
            : window.location.assign("/login")
        }
        className="press mb-3 inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        Retour
      </button>

      <div className="mb-4">
        <h1 className="font-display text-2xl font-bold tracking-tight">
          Politique de confidentialité
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Dernière mise à jour : décembre 2026 · Free Gain
        </p>
      </div>

      <div className="space-y-3">
        {sections.map(({ icon: Icon, title, body }) => (
          <section key={title} className="rounded-lg border bg-card p-4">
            <div className="flex items-center gap-2 font-semibold text-foreground">
              <Icon className="size-4 text-primary" strokeWidth={1.75} />
              <h2 className="text-sm font-semibold">{title}</h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {body}
            </p>
          </section>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs text-muted-foreground">
        <Link to="/terms" className="text-primary hover:underline">
          Conditions d'utilisation
        </Link>
        <span>·</span>
        <Link to="/faq" className="text-primary hover:underline">
          FAQ
        </Link>
        <span>·</span>
        <span>18+ Réservé aux personnes majeures</span>
      </div>
    </div>
  );
}
