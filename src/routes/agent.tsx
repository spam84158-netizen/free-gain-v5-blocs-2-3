import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowUp, Headset } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { sfx } from "@/lib/sfx";
import { notify } from "@/lib/notify";
import { POLL_MS, TICKET_COLS, type SupportMsg, type Ticket } from "@/lib/support";

export const Route = createFileRoute("/agent")({
  validateSearch: (s: Record<string, unknown>): { t?: string } => (typeof s["t"] === "string" && s["t"].length < 60 ? { t: s["t"] } : {}),
  head: () => ({ meta: [{ title: "Espace agent — Christmas Free Gain" }, { name: "robots", content: "noindex" }] }),
  component: AgentPage,
});

type Agent = { user_id: string; first_name: string; is_online: boolean };
const errText = (e: unknown) => (e as { message?: string })?.message ?? "Réessayez dans un instant.";
const waitMin = (t: Ticket) => Math.max(0, Math.floor((Date.now() - new Date(t.escalated_at ?? t.created_at).getTime()) / 60000));

function AgentPage() {
  const { session } = useAuth();
  const uid = session?.user.id;
  const qc = useQueryClient();
  const search = Route.useSearch();
  const [sel, setSel] = useState<string | null>(search.t ?? null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [to, setTo] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const known = useRef<Set<string> | null>(null);

  const me = useQuery({
    queryKey: ["agent-me", uid], enabled: !!uid,
    queryFn: async (): Promise<Agent | null> => { const { data } = await db.from("support_agents").select("user_id, first_name, is_online").eq("user_id", uid!).maybeSingle(); return (data as Agent | null) ?? null; },
  });
  const agent = me.data ?? null;
  const colleagues = useQuery({
    queryKey: ["agent-list"], enabled: !!agent,
    queryFn: async (): Promise<Agent[]> => { const { data } = await db.from("support_agents").select("user_id, first_name, is_online").order("first_name"); return (data ?? []) as Agent[]; },
  });
  const tickets = useQuery({
    queryKey: ["agent-tickets"], enabled: !!agent, refetchInterval: POLL_MS,
    queryFn: async (): Promise<Ticket[]> => { const { data } = await db.from("support_tickets").select(TICKET_COLS).in("status", ["waiting", "active"]).order("escalated_at", { ascending: true }); return (data ?? []) as Ticket[]; },
  });
  const all = tickets.data ?? [];
  const waiting = all.filter((t) => t.status === "waiting");
  const mine = all.filter((t) => t.status === "active" && t.agent_id === uid);
  const ticket = all.find((t) => t.id === sel) ?? null;

  const msgs = useQuery({
    queryKey: ["agent-msgs", sel], enabled: !!agent && !!sel, refetchInterval: POLL_MS,
    queryFn: async (): Promise<SupportMsg[]> => { const { data } = await db.from("support_messages").select("id, ticket_id, sender, body, created_at").eq("ticket_id", sel!).order("id"); return (data ?? []) as SupportMsg[]; },
  });
  const thread = sel ? (msgs.data ?? []) : [];
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [thread.length]);

  // Carillon + notification à l'arrivée d'une nouvelle demande (quand l'agent est en ligne).
  useEffect(() => {
    if (!tickets.data) return;
    const ids = new Set(waiting.map((t) => t.id));
    if (known.current && agent?.is_online) {
      const fresh = waiting.filter((t) => !known.current!.has(t.id));
      if (fresh.length) { sfx("notify"); void notify("Nouvelle demande d'assistance", fresh[0]?.player_name ?? "Joueur", { tag: "support-queue" }); }
    }
    known.current = ids;
  }, [tickets.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = () => { void qc.invalidateQueries({ queryKey: ["agent-tickets"] }); void qc.invalidateQueries({ queryKey: ["agent-msgs"] }); void qc.invalidateQueries({ queryKey: ["agent-me"] }); void qc.invalidateQueries({ queryKey: ["agent-list"] }); };
  const act = async (fn: string, args: Record<string, unknown>, after?: () => void) => {
    setBusy(true);
    const { error } = await db.rpc(fn, args);
    setBusy(false);
    if (error) toast.error("Action impossible", { description: errText(error) }); else after?.();
    refresh();
  };
  const reply = async () => { const q = input.trim(); if (!q || !sel) return; setInput(""); await act("agent_reply", { _ticket: sel, _body: q }); };

  if (!session || me.isLoading) return <div className="p-6 text-center text-sm text-muted-foreground" role="status">Chargement…</div>;
  if (!agent) return <div className="ink-card mx-auto my-10 max-w-sm p-5 text-center text-sm">Espace réservé au personnel du support.</div>;

  const others = (colleagues.data ?? []).filter((a) => a.user_id !== uid);
  const mineOpen = ticket?.status === "active" && ticket.agent_id === uid;
  return (
    <div className="mx-auto w-full max-w-3xl space-y-3 pb-6">
      <div className="ink-card flex items-center gap-3 p-3">
        <Headset className="size-6 shrink-0" />
        <div className="min-w-0 flex-1"><div className="font-display text-base font-extrabold">Espace agent</div><div className="truncate text-xs text-muted-foreground">Nom vu par les joueurs : {agent.first_name} · {waiting.length} en attente</div></div>
        <button type="button" disabled={busy} onClick={() => void act("agent_set_online", { _on: !agent.is_online })}
          className={`press min-h-11 shrink-0 rounded-full border-2 border-edge px-4 text-sm font-bold ${agent.is_online ? "bg-fg-green text-ink" : "bg-card text-foreground"}`}>{agent.is_online ? "En ligne" : "Hors ligne"}</button>
      </div>

      <section className="space-y-2">
        <h2 className="eyebrow">File d'attente ({waiting.length})</h2>
        {waiting.length === 0 && <p className="ink-card p-3 text-sm text-muted-foreground">Aucune demande pour le moment.</p>}
        {waiting.map((t) => (
          <div key={t.id} className={`ink-card flex items-center gap-3 p-3 ${t.id === sel ? "!bg-fg-yellow" : ""}`}>
            <button type="button" onClick={() => setSel(t.id)} className="min-w-0 flex-1 text-left">
              <div className="truncate text-sm font-bold">{t.player_name ?? "Joueur"}</div>
              <div className="truncate text-xs text-muted-foreground">{t.subject ?? "Parler à un agent"} · {waitMin(t)} min</div>
            </button>
            <button type="button" disabled={busy} onClick={() => void act("agent_claim", { _ticket: t.id }, () => setSel(t.id))} className="ink-btn min-h-11 shrink-0 bg-fg-yellow px-3 text-sm font-bold text-ink">Prendre</button>
          </div>
        ))}
      </section>

      <section className="space-y-2">
        <h2 className="eyebrow">Mes conversations ({mine.length})</h2>
        {mine.map((t) => (
          <button key={t.id} type="button" onClick={() => setSel(t.id)} className={`press ink-card block w-full p-3 text-left ${t.id === sel ? "!bg-fg-yellow" : ""}`}>
            <div className="truncate text-sm font-bold">{t.player_name ?? "Joueur"}</div>
            <div className="truncate text-xs text-muted-foreground">{t.subject ?? "Conversation"}</div>
          </button>
        ))}
      </section>

      {ticket && (
        <section className="ink-card flex h-[60dvh] min-h-[360px] flex-col overflow-hidden bg-cream text-ink">
          <div className="flex shrink-0 items-center gap-2 border-b-2 border-edge bg-ink px-3 py-2 text-cream">
            <div className="min-w-0 flex-1 truncate text-sm font-bold">{ticket.player_name ?? "Joueur"}</div>
            {mineOpen && <>
              {others.length > 0 && <>
                <select value={to} onChange={(e) => setTo(e.target.value)} aria-label="Transférer à" className="max-w-[7rem] rounded-lg bg-cream px-2 py-2 text-xs text-ink"><option value="">Transférer…</option>{others.map((a) => <option key={a.user_id} value={a.user_id}>{a.first_name}{a.is_online ? "" : " (hors ligne)"}</option>)}</select>
                <button type="button" disabled={!to || busy} onClick={() => void act("agent_transfer", { _ticket: ticket.id, _to: to }, () => { setTo(""); setSel(null); })} className="min-h-10 rounded-lg bg-fg-yellow px-2 text-xs font-bold text-ink disabled:opacity-40">OK</button>
              </>}
              <button type="button" disabled={busy} onClick={() => void act("agent_close", { _ticket: ticket.id }, () => setSel(null))} className="min-h-10 rounded-lg bg-fg-red px-2 text-xs font-bold text-white">Clôturer</button>
            </>}
          </div>
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3">
            {thread.map((m) => m.sender === "system"
              ? <div key={m.id} className="text-center text-xs text-muted-foreground">{m.body}</div>
              : <div key={m.id} className={`w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-2xl border-2 border-edge px-3 py-2 text-sm ${m.sender === "agent" ? "ml-auto bg-ink text-cream" : "bg-card text-foreground"}`}>{m.sender === "ai" && <div className="text-[10px] font-bold opacity-70">Assistant IA</div>}{m.body}</div>)}
            <div ref={end} />
          </div>
          {mineOpen
            ? <form onSubmit={(e) => { e.preventDefault(); void reply(); }} className="flex shrink-0 items-end gap-2 p-3">
                <textarea rows={1} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void reply(); } }} aria-label="Votre réponse" placeholder="Votre réponse…" className="max-h-28 min-h-12 min-w-0 flex-1 resize-none rounded-2xl border-2 border-edge bg-card px-3 py-3 text-base outline-none" />
                <button type="submit" disabled={busy || !input.trim()} aria-label="Envoyer" className="ink-btn size-12 shrink-0 bg-fg-yellow !p-0 text-ink disabled:opacity-40"><ArrowUp className="size-5" /></button>
              </form>
            : ticket.status === "waiting" && <div className="shrink-0 p-3"><button type="button" disabled={busy} onClick={() => void act("agent_claim", { _ticket: ticket.id })} className="ink-btn w-full bg-fg-yellow text-ink">Prendre en charge</button></div>}
        </section>
      )}
    </div>
  );
}
