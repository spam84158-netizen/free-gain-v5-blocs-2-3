import { Link } from "@tanstack/react-router";
import { BadgeCheck, Gift, Gamepad2, Wallet, UserPlus } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useStore } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { KycForm } from "./KycForm";
import { KYC_FOR_BONUS, MIN_DEPOSIT, WELCOME_PERCENT } from "@/lib/rules";

const STEPS = [
  { icon: UserPlus, title: "Créez votre compte", text: "Inscription gratuite, en quelques secondes." },
  { icon: BadgeCheck, title: "Confirmez votre pièce d'identité", text: "Recto et verso : c'est ce qui débloque le bonus." },
  { icon: Wallet, title: `Déposez dès ${fmtF(MIN_DEPOSIT)}`, text: "Le montant que vous voulez, à partir de ce minimum." },
  { icon: Gamepad2, title: `Recevez ${WELCOME_PERCENT} % de bonus`, text: "Jouez-le sur les jeux bonus du casino : vos gains sont retirables." },
] as const;

/** Petite page affichée avant la création du compte : explique le bonus de 200 % sur le premier rechargement. */
export function BonusPromoSheet({ onContinue }: { onContinue: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={`Bonus de ${WELCOME_PERCENT} % sur votre premier rechargement`} className="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 p-3 sm:items-center">
      <div className="ink-card max-h-[92dvh] w-full max-w-md overflow-y-auto bg-cream p-5 text-ink">
        <div className="flex flex-col items-center text-center">
          <span className="flex size-16 items-center justify-center rounded-full border-2 border-edge bg-fg-yellow" style={{ boxShadow: "0 4px 0 var(--edge-shadow)" }}><Gift className="size-8" /></span>
          <div className="eyebrow mt-4">Offre de bienvenue</div>
          <h2 className="mt-1 font-display text-[clamp(28px,8vw,38px)] font-extrabold leading-tight"><span className="num">{WELCOME_PERCENT} %</span> de bonus</h2>
          <p className="mt-1 text-sm text-muted-foreground">sur votre premier rechargement</p>
        </div>
        <ol className="mt-5 space-y-2.5">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex items-start gap-3 rounded-2xl border-2 border-edge bg-card p-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-fg-yellow text-ink"><s.icon className="size-4" /></span>
              <span className="min-w-0"><span className="block text-sm font-extrabold"><span className="num mr-1">{i + 1}.</span>{s.title}</span><span className="block text-xs text-muted-foreground">{s.text}</span></span>
            </li>
          ))}
        </ol>
        <button onClick={onContinue} className="ink-btn mt-5 min-h-14 w-full bg-fg-red text-base font-bold text-white">Créer mon compte</button>
      </div>
    </div>
  );
}

/** Portefeuille : état du bonus de bienvenue. Jamais de bouton « Retirer » ici : le bonus se joue, il ne se retire pas. */
export function BonusWalletCard() {
  const { profile, kyc } = useAuth();
  const { bonus } = useStore();
  const got = !!profile?.welcome_bonus || bonus > 0;

  if (bonus > 0) {
    return (
      <section className="ink-card mx-4 space-y-3 bg-fg-green/15 p-4" aria-label="Solde bonus">
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-fg-green text-ink"><Gift className="size-5" /></span>
          <div className="min-w-0">
            <div className="font-display text-lg font-extrabold leading-tight">Bonus à jouer : <span className="num">{fmtF(bonus)}</span></div>
            <p className="mt-0.5 text-xs text-muted-foreground">Jouez-le sur les jeux bonus du casino. Vos gains vont sur votre solde disponible, retirables.</p>
          </div>
        </div>
        <Link to="/casino" className="ink-btn min-h-12 w-full bg-fg-yellow text-sm font-bold text-ink"><Gamepad2 className="size-4" />Jouer au casino</Link>
      </section>
    );
  }
  if (got || !KYC_FOR_BONUS) return null;

  return (
    <section className="mx-4 space-y-3" aria-label={`Bonus ${WELCOME_PERCENT} %`}>
      <div className="ink-card flex items-start gap-3 bg-fg-yellow/25 p-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-fg-yellow text-ink"><Gift className="size-5" /></span>
        <div className="min-w-0">
          <div className="font-display text-lg font-extrabold leading-tight"><span className="num">{WELCOME_PERCENT} %</span> de bonus sur votre 1er dépôt</div>
          <p className="mt-1 text-xs text-muted-foreground">
            {kyc === "approved" ? <>Identité confirmée. Déposez dès <span className="num">{fmtF(MIN_DEPOSIT)}</span> : le bonus arrive après la validation du dépôt.</>
              : kyc === "pending" ? "Votre pièce d'identité est en cours de vérification. Dès qu'elle est validée, déposez dès " + fmtF(MIN_DEPOSIT) + " pour recevoir le bonus."
              : <>Pour recevoir le bonus, confirmez d'abord votre pièce d'identité, puis déposez dès <span className="num">{fmtF(MIN_DEPOSIT)}</span>.</>}
          </p>
        </div>
      </div>
      {kyc !== "approved" && kyc !== "pending" && <KycForm submitLabel="Envoyer ma pièce d'identité" />}
    </section>
  );
}
