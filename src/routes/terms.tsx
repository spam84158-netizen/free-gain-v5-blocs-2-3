import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/terms")({
  head: () => ({ meta: [
    { title: "Conditions d'utilisation — Christmas Free Gain" },
    { name: "description", content: "Conditions générales, confidentialité et jeu responsable sur Christmas Free Gain." },
    { property: "og:title", content: "Conditions d'utilisation — Christmas Free Gain" },
    { property: "og:description", content: "Règles d'utilisation de la plateforme Christmas Free Gain." },
    { property: "og:type", content: "article" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Terms,
});

const sections = [
  ["1. Accès", "Christmas Free Gain est réservé aux personnes majeures (18 ans et plus). Un seul compte par personne, numéro de téléphone et compte de paiement à votre nom."],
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
    <div className="fg-content-page fg-stagger mx-auto max-w-3xl space-y-6 px-4 pb-12 pt-5 sm:px-6">
      <button onClick={() => window.history.length > 1 ? router.history.back() : void router.navigate({ to: "/login" })} className="ink-btn inline-flex min-h-11 bg-cream px-4 text-sm text-ink"><ArrowLeft className="size-3.5" />Retour</button>
      <header className="rounded-[26px] border-2 border-edge bg-fg-yellow p-5 text-ink sm:p-7" style={{ boxShadow: "0 5px 0 var(--edge-shadow)" }}>
        <div className="eyebrow mb-3">Les règles du jeu</div>
      <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight">Conditions d'utilisation</h1>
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
      <Link to="/faq" className="ink-btn flex w-full bg-cream text-center text-sm text-ink">Questions fréquentes</Link>
    </div>
  );
}
