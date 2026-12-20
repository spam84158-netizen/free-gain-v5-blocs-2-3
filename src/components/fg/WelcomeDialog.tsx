import { Link } from "@tanstack/react-router";
import { PartyPopper } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/lib/auth";
import { fmtF } from "@/lib/format";

/** Shown once when the first-deposit bonus lands. */
export function WelcomeDialog() {
  const { welcome, dismissWelcome } = useAuth();
  return (
    <Dialog open={welcome > 0} onOpenChange={(o) => !o && dismissWelcome()}>
      <DialogContent className="ink-card max-w-sm gap-5 bg-cream p-6 text-center text-ink">
        <span className="mx-auto flex size-16 items-center justify-center rounded-full border-2 border-edge bg-fg-yellow shadow-card"><PartyPopper className="size-8" /></span>
        <DialogTitle className="num text-3xl font-extrabold tracking-tight">+{fmtF(welcome)} de bonus</DialogTitle>
        <DialogDescription className="text-sm leading-relaxed text-muted-foreground">Votre premier dépôt est validé : votre bonus de bienvenue de 200 % est crédité sur votre solde bonus. Jouez-le sur les jeux bonus du casino ; vos gains se retirent.</DialogDescription>
        <div className="grid grid-cols-2 gap-3 pt-2">
          <button onClick={dismissWelcome} className="ink-btn bg-cream text-sm text-ink">Fermer</button>
          <Link to="/casino" onClick={dismissWelcome} className="ink-btn bg-fg-yellow text-sm text-ink">Jouer</Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
