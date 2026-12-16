import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dices, Trash2, UserPlus } from "lucide-react";
import { db } from "@/lib/db";

type AgentRow = { user_id: string | null; email: string | null; agent_alias: string; is_online: boolean; pending: boolean; created_at: string };
const errText = (e: unknown) => (e as { message?: string })?.message ?? "Réessayez dans un instant.";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Onglet « Équipe » : nommer un agent d'assistance avec son e-mail.
 * Le joueur ne voit JAMAIS l'e-mail ni le vrai prénom : seulement le nom au hasard (alias) donné ici.
 */
export function AgentsAdmin() {
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [alias, setAlias] = useState("");
  const list = useQuery({
    queryKey: ["admin", "agents"],
    queryFn: async (): Promise<AgentRow[]> => { const { data, error } = await db.rpc("admin_list_agents"); if (error) throw error; return (data ?? []) as AgentRow[]; },
  });
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["admin", "agents"] }); };
  const add = useMutation({
    mutationFn: async () => { const { data, error } = await db.rpc("admin_add_agent", { _email: email.trim(), _first_name: alias.trim() || null }); if (error) throw error; return data as string; },
    onSuccess: (r) => { toast.success(r === "invite" ? "Ajouté : agent dès sa première connexion" : "Agent ajouté"); setEmail(""); setAlias(""); refresh(); },
    onError: (e) => toast.error("Ajout impossible", { description: errText(e) }),
  });
  const remove = useMutation({
    mutationFn: async (mail: string) => { const { error } = await db.rpc("admin_remove_agent", { _email: mail }); if (error) throw error; },
    onSuccess: () => { toast.success("Agent retiré"); refresh(); },
    onError: (e) => toast.error("Retrait impossible", { description: errText(e) }),
  });
  const reroll = useMutation({
    mutationFn: async (mail: string) => { const { data, error } = await db.rpc("admin_reroll_agent", { _email: mail }); if (error) throw error; return data as string; },
    onSuccess: (n) => { toast.success(`Nouveau nom : ${n}`); refresh(); },
    onError: (e) => toast.error("Changement impossible", { description: errText(e) }),
  });
  const valid = EMAIL.test(email.trim());
  const rows = list.data ?? [];

  return (
    <div className="space-y-4">
      <form onSubmit={(e) => { e.preventDefault(); if (valid && !add.isPending) add.mutate(); }} className="ink-card space-y-3 p-4">
        <div className="flex items-center gap-2 font-display text-base font-extrabold"><UserPlus className="size-5" />Nommer un agent d'assistance</div>
        <p className="text-xs text-muted-foreground">Saisissez son e-mail. La personne reçoit un nom au hasard : c'est le seul nom que les joueurs verront. Son e-mail reste visible de vous seul. Si elle n'a pas encore de compte, elle devient agent à sa première connexion, puis ouvre <b>/agent</b>.</p>
        <input type="email" inputMode="email" autoCapitalize="none" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="e-mail@exemple.com" aria-label="E-mail de l'agent" className="min-h-12 w-full rounded-2xl border-2 border-edge bg-card px-3 text-base outline-none" />
        <input value={alias} onChange={(e) => setAlias(e.target.value)} maxLength={40} placeholder="Nom affiché (laisser vide = nom au hasard)" aria-label="Nom affiché" className="min-h-12 w-full rounded-2xl border-2 border-edge bg-card px-3 text-base outline-none" />
        <button type="submit" disabled={!valid || add.isPending} className="ink-btn min-h-12 w-full bg-fg-yellow text-ink disabled:opacity-40">{add.isPending ? "Ajout…" : "Nommer agent"}</button>
      </form>

      <section className="space-y-2">
        <h3 className="eyebrow">Équipe ({rows.length})</h3>
        {list.isLoading && <p className="ink-card p-3 text-sm text-muted-foreground" role="status">Chargement…</p>}
        {list.isError && <p className="ink-card p-3 text-sm">Liste indisponible : exécutez d'abord <b>sql/pending/013-equipe-support-complet.sql</b> dans Supabase. ({errText(list.error)})</p>}
        {!list.isLoading && !list.isError && rows.length === 0 && <p className="ink-card p-3 text-sm text-muted-foreground">Aucun agent pour le moment.</p>}
        {rows.map((a) => (
          <div key={`${a.email}-${a.user_id ?? "i"}`} className="ink-card flex items-center gap-3 p-3">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold">{a.agent_alias}{a.pending ? <span className="ml-2 rounded-full bg-fg-yellow px-2 py-0.5 text-[10px] font-bold text-ink">en attente de connexion</span> : a.is_online ? <span className="ml-2 rounded-full bg-fg-green px-2 py-0.5 text-[10px] font-bold text-ink">en ligne</span> : null}</div>
              <div className="truncate text-xs text-muted-foreground">{a.email ?? "—"}</div>
            </div>
            {a.email && <>
              <button type="button" aria-label="Nouveau nom au hasard" title="Nouveau nom au hasard" disabled={reroll.isPending} onClick={() => reroll.mutate(a.email!)} className="press flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-card"><Dices className="size-5" /></button>
              <button type="button" aria-label="Retirer" title="Retirer" disabled={remove.isPending} onClick={() => { if (window.confirm(`Retirer ${a.agent_alias} (${a.email}) de l'équipe ?`)) remove.mutate(a.email!); }} className="press flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-fg-red text-white"><Trash2 className="size-5" /></button>
            </>}
          </div>
        ))}
      </section>
    </div>
  );
}
