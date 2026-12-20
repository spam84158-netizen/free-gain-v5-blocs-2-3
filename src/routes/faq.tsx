import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { ChevronDown } from "lucide-react";

export const Route = createFileRoute("/faq")({
  head: () => ({ meta: [
    { title: "FAQ — Christmas Free Gain" },
    { name: "description", content: "Réponses sur les dépôts, retraits, bonus et paris Christmas Free Gain." },
    { property: "og:title", content: "FAQ — Christmas Free Gain" },
    { property: "og:description", content: "Toutes les réponses sur Christmas Free Gain." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Faq,
});

const faq = [
  ["Comment déposer ?", "Portefeuille → Déposer. Choisissez Wave ou votre réseau mobile (Orange Money, MTN, Moov), saisissez le montant et suivez les étapes. Dépôt minimum : 3 000 F. Le dépôt est crédité après validation du paiement."],
  ["À partir de combien puis-je retirer ?", "Dès 2 000 F, après avoir rempli la condition de mise. Seul l'argent réel et les gains peuvent être retirés : le solde bonus ne se retire pas. Aucune pièce d'identité n'est demandée en dessous de 10 000 F ; à partir de 10 000 F (dépôt ou retrait), votre pièce d'identité recto/verso doit être validée."],
  ["Quels sont les bonus ?", "Bonus du 1er dépôt : 15 % du montant déposé, dès 5 000 F, une fois votre identité validée. Bonus quotidien : 500 F, une seule fois tous les 3 jours, après votre première recharge validée. Mission « Placer 3 paris » : 100 F tous les 3 jours. Parrainage : 1 000 F par ami vérifié. Tous ces bonus restent sur le solde bonus, non retirable ; les gains que vous en tirez, eux, se retirent."],
  ["Comment fonctionne le cashback ?", "Il est indiqué dans la page Promos : une part de vos pertes nettes au casino sur la semaine vous est rendue en solde bonus. Le solde bonus ne se retire pas."],
  ["Qu'est-ce que la roue du jour et le quiz ?", "Un tour de roue gratuit, disponible après votre première recharge validée ; il crédite du solde bonus. Le quiz foot est payant : mise dès 300 F, 5 questions de 10 secondes, chaque bonne réponse multiplie le gain par la cote de la question."],
  ["Où trouver mes coupons ?", "Profil → Mes paris : coupons en cours avec cash-out, et coupons réglés."],
  ["Comment fonctionne le parrainage ?", "Page Parrainage : copiez votre lien ou partagez votre code. Vous recevez 1 000 F pour chaque ami vérifié qui dépose."],
  ["Comment fonctionnent les niveaux de fidélité ?", "Votre niveau dépend du total de vos mises : Cuivre, Bronze (25 000 F), Argent (100 000 F), Or (500 000 F), Rubis (2 000 000 F), Saphir (5 000 000 F), Diamant (15 000 000 F), VIP (50 000 000 F). Votre niveau et votre progression sont dans le Profil."],
  ["Comment contacter l'assistance ?", "Profil → Assistance. Notre assistant répond d'abord ; touchez « Parler à un agent » pour écrire à une personne de l'équipe."],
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
