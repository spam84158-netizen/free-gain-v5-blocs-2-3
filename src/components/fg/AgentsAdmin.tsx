import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Headset } from "lucide-react";
import { db } from "@/lib/db";

type Agent = { user_id: string; display_name: string; enabled: boolean; email: string | null };
const field = "mt-1 h-10 w-full min-w-0 rounded-xl border-2 border-edge bg-background px-3 text-sm text-foreground outline-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge";

/** Attribution du rôle agent (support). Un agent répond aux joueurs dans /agent et n'a aucun accès à l'administration. */
export function AgentsAdmin() {
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const list = useQuery({ queryKey: ["admin", "agents"], queryFn: async () => {
    const { data, error } = await db.rpc("admin_list_agents");
    if (error) throw error; return (data ?? []) as Agent[];
  } });
  const save = useMutation({
    mutationFn: async (a: { email: string; name: string; enabled: boolean }) => {
      const { error } = await db.rpc("admin_set_agent", { _email: a.email, _display_name: a.name, _enabled: a.enabled });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Agent enregistré"); setEmail(""); setName(""); void qc.invalidateQueries({ queryKey: ["admin", "agents"] }); },
    onError: (e: Error) => toast.error(/user_not_found/.test(e.message) ? "Aucun compte avec cet e-mail. La personne doit d'abord se connecter une fois." : "Enregistrement impossible", { description: /user_not_found/.test(e.message) ? undefined : e.message }),
  });
  return (
    <div className="space-y-4">
      <div className="ink-card p-4">
        <div className="flex items-center gap-2"><Headset className="size-4" /><h2 className="font-display text-base font-extrabold">Agents du support</h2></div>
        <p className="mt-1 text-xs text-muted-foreground">Répondent dans l'Espace Agent. Aucun accès aux dépôts, retraits, crédits ni réglages.</p>
        <form className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); if (email.trim() && name.trim().length >= 2) save.mutate({ email, name, enabled: true }); }}>
          <label className="text-xs font-semibold">E-mail du compte<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="agent@gmail.com" className={field} /></label>
          <label className="text-xs font-semibold">Pseudo vu par le joueur<input required minLength={2} maxLength={30} value={name} onChange={(e) => setName(e.target.value)} placeholder="Marc" className={field} /></label>
          <button type="submit" disabled={save.isPending} className="ink-btn !min-h-10 bg-fg-yellow text-ink">Ajouter</button>
        </form>
      </div>
      {list.isError && <div className="ink-card p-4 text-xs text-muted-foreground">Liste indisponible : exécutez d'abord les scripts <span className="num">003</span> et <span className="num">004</span> de <span className="num">sql/pending/</span>.</div>}
      {(list.data ?? []).map((a) => (
        <div key={a.user_id} className="ink-card grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3">
          <div className="min-w-0"><div className="truncate text-sm font-bold">Agent : {a.display_name}</div><div className="truncate text-xs text-muted-foreground">{a.email ?? a.user_id}</div></div>
          <button type="button" disabled={save.isPending} onClick={() => save.mutate({ email: a.email ?? "", name: a.display_name, enabled: !a.enabled })} className={a.enabled ? "ink-btn !min-h-9 bg-card !px-3 text-xs text-foreground" : "ink-btn !min-h-9 bg-fg-green !px-3 text-xs text-ink"}>{a.enabled ? "Retirer le rôle" : "Réactiver"}</button>
        </div>
      ))}
      {list.data?.length === 0 && <div className="fg-empty"><strong>Aucun agent</strong>Ajoutez le premier avec son e-mail de connexion.</div>}
    </div>
  );
}
