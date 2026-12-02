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
      <DialogContent className="max-w-sm rounded-3xl text-center">
        <span className="bg-grad-gold mx-auto flex size-16 items-center justify-center rounded-2xl"><PartyPopper className="size-8" /></span>
        <DialogTitle className="font-display text-2xl">+{fmtF(welcome)} reçus</DialogTitle>
        <DialogDescription>Votre premier dépôt est validé et votre bonus de bienvenue est crédité. Vous pouvez maintenant retirer, après la confirmation de votre identité.</DialogDescription>
        <div className="grid grid-cols-2 gap-2 pt-2">
          <button onClick={dismissWelcome} className="press h-11 rounded-xl border bg-elevated text-sm font-semibold">Confirmer</button>
          <Link to="/wallet" search={{ tab: "wd" }} onClick={dismissWelcome} className="press bg-grad-primary flex h-11 items-center justify-center rounded-xl text-sm font-bold">Retirer</Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
