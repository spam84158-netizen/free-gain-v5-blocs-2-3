import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldCheck, Clock, CheckCircle2, XCircle, Camera, Send, Search, Wallet } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { KycForm } from "@/components/fg/KycForm";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/verification")({
  head: () => ({ meta: [
    { title: "Vérification d'identité — Free Gain" },
    { name: "robots", content: "noindex" },
  ] }),
  component: Verification,
});

const STEPS = [
  { icon: Camera, title: "Photographiez votre pièce", text: "Recto et verso d'une pièce d'identité valide (CNI, passeport, permis). Photos nettes, les 4 coins visibles." },
  { icon: Send, title: "Envoyez le dossier", text: "Les deux photos sont envoyées de façon sécurisée. Elles ne servent qu'à la vérification." },
  { icon: Search, title: "Examen par l'équipe", text: "Un agent contrôle votre dossier. Comptez en général quelques heures." },
  { icon: Wallet, title: "Retraits débloqués", text: "Une fois validée, vos retraits (y compris au-dessus de 10 000 F) sont ouverts." },
];

function Verification() {
  const { kyc, profile } = useAuth();
  const required = !!profile?.withdraw_verification_required;
  const state = {
    none: { icon: ShieldCheck, tone: "bg-fg-yellow", title: "Vérification à faire", text: required ? "Votre compte doit être vérifié pour retirer." : "Obligatoire pour retirer 10 000 F ou plus." },
    pending: { icon: Clock, tone: "bg-fg-amber", title: "Dossier en cours d'examen", text: "Votre pièce est en cours de contrôle. Nous vous prévenons dès que c'est validé." },
    approved: { icon: CheckCircle2, tone: "bg-fg-green", title: "Compte vérifié", text: "Votre identité est confirmée. Aucun autre document n'est demandé." },
    rejected: { icon: XCircle, tone: "bg-fg-red text-white", title: "Dossier refusé", text: "Votre dernière pièce n'a pas pu être validée. Renvoyez des photos plus nettes." },
  }[kyc];
  const Icon = state.icon;
  const current = kyc === "approved" ? 4 : kyc === "pending" ? 3 : 0;

  return (
    <div className="fg-content-page fg-stagger mx-auto w-full max-w-xl space-y-5 px-4 pb-10 pt-3">
      <section className="rounded-[24px] border-2 border-edge bg-ink p-4 text-cream" style={{ boxShadow: "0 6px 0 var(--fg-yellow)" }}>
        <span className="eyebrow">Sécurité du compte</span>
        <div className="mt-3 flex items-center gap-3.5">
          <span className={cn("flex size-14 shrink-0 items-center justify-center rounded-full border-2 border-edge text-ink", state.tone)}>
            <Icon className="size-7" strokeWidth={2.2} />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-xl font-extrabold leading-tight">{state.title}</h1>
            <p className="mt-1 text-sm opacity-80">{state.text}</p>
          </div>
        </div>
      </section>

      <section aria-label="Comment ça marche">
        <div className="mb-3">
          <div className="eyebrow">En 4 étapes</div>
          <h2 className="font-display text-xl font-extrabold">Comment ça marche</h2>
        </div>
        <ol className="space-y-2.5">
          {STEPS.map((s, i) => {
            const S = s.icon;
            const done = i < current;
            return (
              <li key={s.title} className="ink-card flex items-start gap-3 p-3.5">
                <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-edge text-ink", done ? "bg-fg-green" : "bg-fg-yellow")}>
                  {done ? <CheckCircle2 className="size-5" /> : <S className="size-5" />}
                </span>
                <span className="min-w-0">
                  <span className="block font-display text-sm font-bold leading-snug">{i + 1}. {s.title}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{s.text}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      {kyc === "approved"
        ? <Link to="/wallet" search={{ tab: "wd" }} className="ink-btn w-full bg-fg-yellow text-ink">Aller retirer</Link>
        : <section aria-label="Envoyer ma pièce d'identité"><KycForm /></section>}

      <p className="text-center text-xs text-muted-foreground">Vos photos sont confidentielles et ne sont vues que par l'équipe de vérification.</p>
    </div>
  );
}
