import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [
    { title: "Nouveau mot de passe — Christmas Free Gain" },
    { name: "description", content: "Choisissez un nouveau mot de passe pour votre compte Christmas Free Gain." },
    { property: "og:title", content: "Nouveau mot de passe — Christmas Free Gain" },
    { property: "og:description", content: "Réinitialisation du mot de passe Christmas Free Gain." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: Reset,
});

function Reset() {
  const nav = useNavigate();
  const [pwd, setPwd] = useState("");
  const [pwd2, setPwd2] = useState("");
  const [busy, setBusy] = useState(false);
  // "checking" until Supabase has read the recovery link; "ok" = a recovery session exists; "invalid" = link missing/expired.
  const [state, setState] = useState<"checking" | "ok" | "invalid">("checking");
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (event === "SIGNED_IN" && session)) setState("ok");
    });
    void supabase.auth.getSession().then(({ data }) => { if (data.session) setState("ok"); });
    const t = setTimeout(() => setState((s) => (s === "checking" ? "invalid" : s)), 4000);
    return () => { sub.subscription.unsubscribe(); clearTimeout(t); };
  }, []);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwd.length < 8) { toast.error("8 caractères minimum"); return; }
    if (pwd !== pwd2) { toast.error("Les deux mots de passe sont différents"); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pwd });
    setBusy(false);
    if (error) { toast.error("Lien expiré ou invalide. Redemandez un lien depuis la page de connexion."); setState("invalid"); return; }
    toast.success("Mot de passe mis à jour"); nav({ to: "/" });
  };
  if (state !== "ok") return (
    <div className="fg-content-page fg-stagger mx-auto max-w-lg px-4 py-10 text-center">
      <div className="ink-chip mb-5 inline-flex bg-fg-yellow px-4 py-2 text-ink"><span className="eyebrow">Sécurité du compte</span></div>
      <h1 className="font-display text-2xl font-bold">Nouveau mot de passe</h1>
      {state === "checking"
        ? <p role="status" className="ink-card mt-6 flex items-center justify-center gap-3 p-6 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" />Vérification du lien…</p>
        : <>
            <p role="alert" className="ink-card mt-6 p-6 text-left text-sm leading-relaxed text-muted-foreground">Ce lien est invalide ou a expiré. Demandez-en un nouveau depuis la page de connexion (« Mot de passe oublié ? »).</p>
            <Link to="/login" className="ink-btn mt-6 w-full bg-fg-yellow text-ink">Retour à la connexion</Link>
          </>}
    </div>
  );
  return (
    <div className="fg-content-page fg-stagger mx-auto max-w-lg px-4 py-10">
      <div className="ink-chip mb-5 inline-flex bg-fg-yellow px-4 py-2 text-ink"><span className="eyebrow">Sécurité du compte</span></div>
      <h1 className="font-display text-2xl font-bold">Nouveau mot de passe</h1>
      <form onSubmit={save} className="ink-card mt-6 space-y-6 p-5 sm:p-8">
        <label className="block text-sm font-bold">Nouveau mot de passe
          <input type="password" autoComplete="new-password" minLength={8} required value={pwd} onChange={(e) => setPwd(e.target.value)} className="ink-card num mt-3 min-h-13 w-full bg-cream px-4 outline-none focus-visible:ring-2 focus-visible:ring-edge focus-visible:ring-offset-4" /></label>
        <label className="block text-sm font-bold">Confirmer le mot de passe
          <input type="password" autoComplete="new-password" minLength={8} required value={pwd2} onChange={(e) => setPwd2(e.target.value)} className="ink-card num mt-3 min-h-13 w-full bg-cream px-4 outline-none focus-visible:ring-2 focus-visible:ring-edge focus-visible:ring-offset-4" /></label>
        <button disabled={busy} className="ink-btn w-full bg-fg-yellow text-ink disabled:opacity-60">{busy && <Loader2 className="size-4 animate-spin" />}Enregistrer</button>
      </form>
    </div>
  );
}
