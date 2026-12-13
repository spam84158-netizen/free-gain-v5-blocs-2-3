import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [
    { title: "Nouveau mot de passe — Free Gain" },
    { name: "description", content: "Choisissez un nouveau mot de passe pour votre compte Free Gain." },
    { property: "og:title", content: "Nouveau mot de passe — Free Gain" },
    { property: "og:description", content: "Réinitialisation du mot de passe Free Gain." },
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
    <div className="fg-content-page mx-auto max-w-md p-5 text-center">
      <h1 className="font-display text-2xl font-bold">Nouveau mot de passe</h1>
      {state === "checking"
        ? <p className="mt-4 flex items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" />Vérification du lien…</p>
        : <>
            <p className="mt-4 text-sm text-muted-foreground">Ce lien est invalide ou a expiré. Demandez-en un nouveau depuis la page de connexion (« Mot de passe oublié ? »).</p>
            <Link to="/login" className="press mt-4 inline-flex h-12 items-center justify-center rounded-xl bg-primary px-6 font-semibold text-primary-foreground">Retour à la connexion</Link>
          </>}
    </div>
  );
  return (
    <div className="mx-auto max-w-md p-5">
      <h1 className="font-display text-2xl font-bold">Nouveau mot de passe</h1>
      <form onSubmit={save} className="mt-4 space-y-3">
        <label className="block text-sm">Nouveau mot de passe
          <input type="password" autoComplete="new-password" minLength={8} required value={pwd} onChange={(e) => setPwd(e.target.value)} className="mt-1 h-12 w-full rounded-xl border bg-card px-3 outline-hidden focus:border-primary" /></label>
        <label className="block text-sm">Confirmer le mot de passe
          <input type="password" autoComplete="new-password" minLength={8} required value={pwd2} onChange={(e) => setPwd2(e.target.value)} className="mt-1 h-12 w-full rounded-xl border bg-card px-3 outline-hidden focus:border-primary" /></label>
        <button disabled={busy} className="press flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-foreground disabled:opacity-60">{busy && <Loader2 className="size-4 animate-spin" />}Enregistrer</button>
      </form>
    </div>
  );
}
