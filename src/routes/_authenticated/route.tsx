import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase, supabaseConfigured } from "@/lib/supabase/client";
import { useAuth } from "@/lib/auth";

// L'espace administrateur n'apparaît nulle part sur le site des joueurs : on y entre uniquement par l'adresse /admin.
// Sans session, cette adresse affiche le formulaire de connexion administrateur à la place de la page.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  component: AdminGate,
});

function AdminGate() {
  const { session, ready } = useAuth();
  if (!ready) return <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-busy="true"><Loader2 className="size-6 animate-spin" /></div>;
  return session ? <Outlet /> : <AdminSignIn />;
}

function AdminSignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    if (!supabaseConfigured) { toast("Aperçu de démonstration : la connexion n'est pas branchée ici."); return; }
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    setBusy(false);
    if (error) toast.error("Identifiants administrateur incorrects.");
  };
  const field = "ink-card flex min-h-12 items-center gap-2 bg-card px-3 focus-within:ring-2 focus-within:ring-edge";
  const input = "!min-h-0 min-w-0 w-full !border-0 bg-transparent !p-0 text-sm !shadow-none outline-none";
  return (
    <div className="flex min-h-[80vh] items-center justify-center bg-background px-5 py-10 text-foreground">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4">
        <h1 className="text-center font-display text-2xl font-extrabold tracking-tight">Administration</h1>
        <label className="block text-xs">
          <span className="mb-1 block text-muted-foreground">Adresse e-mail</span>
          <div className={field}><input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={input} /></div>
        </label>
        <label className="block text-xs">
          <span className="mb-1 block text-muted-foreground">Mot de passe</span>
          <div className={field}>
            <input type={show ? "text" : "password"} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"} className="flex size-11 shrink-0 items-center justify-center text-muted-foreground">
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </label>
        <button type="submit" disabled={busy} className="ink-btn w-full bg-ink text-cream disabled:opacity-60">
          {busy ? <Loader2 className="size-4 animate-spin" /> : "Se connecter"}
        </button>
        <p className="text-center text-xs text-muted-foreground"><Link to="/login" className="underline">Retour au site</Link></p>
      </form>
    </div>
  );
}
