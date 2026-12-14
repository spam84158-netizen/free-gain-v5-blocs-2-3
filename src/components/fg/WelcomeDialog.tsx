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
        <DialogTitle className="num text-3xl font-extrabold tracking-tight">+{fmtF(welcome)} reçus</DialogTitle>
        <DialogDescription className="text-sm leading-relaxed text-muted-foreground">Votre premier dépôt est validé et votre bonus de bienvenue est crédité. Vous pouvez maintenant retirer, après la confirmation de votre identité.</DialogDescription>
        <div className="grid grid-cols-2 gap-3 pt-2">
          <button onClick={dismissWelcome} className="ink-btn bg-cream text-sm text-ink">Confirmer</button>
          <Link to="/wallet" search={{ tab: "wd" }} onClick={dismissWelcome} className="ink-btn bg-fg-yellow text-sm text-ink">Retirer</Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
