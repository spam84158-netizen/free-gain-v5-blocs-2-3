import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Headset, Phone, User, CheckCircle2, ArrowLeft } from "lucide-react";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { sfx } from "@/lib/sfx";
import { isTicketId } from "@/lib/support-pending";
import { ChatThread, Composer, type SupportMsg } from "@/components/fg/SupportChat";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/agent")({
  validateSearch: (s: Record<string, unknown>): { ticket?: string } => (isTicketId(s["ticket"]) ? { ticket: s["ticket"] } : {}),
  head: () => ({ meta: [{ title: "Espace Agent — Free Gain" }, { name: "robots", content: "noindex" }] }),
  component: AgentSpace,
});

type Row = { id: string; status: "ai" | "waiting" | "assigned" | "closed"; subject: string; agent_name: string | null; mine: boolean; player_name: string; player_phone: string; created_at: string; updated_at: string };
const ERRORS: Record<string, string> = { already_taken: "Un autre agent a déjà pris ce ticket.", ticket_closed: "Ce ticket est terminé.", not_assigned: "Prenez d'abord le ticket en charge.", forbidden: "Accès réservé à l'équipe." };
const explain = (msg: string) => Object.entries(ERRORS).find(([k]) => msg.includes(k))?.[1] ?? "Action impossible, réessayez.";

function AgentSpace() {
  const { ticket } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { ready, session } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [denied, setDenied] = useState(false);
  const [msgs, setMsgs] = useState<SupportMsg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const waitingCount = useRef<number | null>(null);
  const lastUserMsg = useRef<number | null>(null);

  const current = rows?.find((r) => r.id === ticket) ?? null;

  const loadQueue = useCallback(async () => {
    const { data, error } = await db.rpc("support_queue");
    if (error) { setDenied(true); return; }
    const list = (data ?? []) as Row[];
    const waiting = list.filter((r) => r.status === "waiting").length;
    if (waitingCount.current !== null && waiting > waitingCount.current) sfx("notify");
    waitingCount.current = waiting;
    setDenied(false); setRows(list);
  }, []);

  const loadMsgs = useCallback(async (id: string) => {
    const { data, error } = await db.from("support_messages").select("id, sender, body, agent_name, created_at").eq("ticket_id", id).order("id", { ascending: true }).limit(300);
    if (error) return;
    const list = (data ?? []) as SupportMsg[];
    const last = [...list].reverse().find((m) => m.sender === "user");
    if (last && typeof last.id === "number") { if (lastUserMsg.current !== null && last.id > lastUserMsg.current) sfx("notify"); lastUserMsg.current = last.id; }
    else if (lastUserMsg.current === null) lastUserMsg.current = 0;
    setMsgs(list);
  }, []);

  useEffect(() => {
    if (!session) return;
    void loadQueue();
    const t = setInterval(() => { if (document.visibilityState === "visible") void loadQueue(); }, 5000);
    return () => clearInterval(t);
  }, [session, loadQueue]);

  useEffect(() => {
    lastUserMsg.current = null; setMsgs([]);
    if (!ticket || denied) return;
    void loadMsgs(ticket);
    const t = setInterval(() => { if (document.visibilityState === "visible") void loadMsgs(ticket); }, 3000);
    return () => clearInterval(t);
  }, [ticket, denied, loadMsgs]);

  const run = async (fn: string, args: Record<string, unknown>, ok?: string) => {
    setBusy(true);
    const { error } = await db.rpc(fn, args);
    setBusy(false);
    if (error) { toast.error(explain(error.message)); return false; }
    if (ok) toast.success(ok);
    await loadQueue(); if (ticket) await loadMsgs(ticket);
    return true;
  };
  const reply = async () => {
    const body = input.trim();
    if (!body || !ticket) return;
    setInput("");
    if (!(await run("support_agent_reply", { _ticket: ticket, _body: body }))) setInput(body);
  };

  if (!ready || (!rows && !denied)) return <div className="fg-agent"><div className="fg-empty"><strong>Espace Agent</strong>Ouverture…</div></div>;
  if (denied) return (
    <div className="fg-agent"><div className="fg-empty"><strong>Accès réservé à l'équipe</strong>Ce compte n'a pas le rôle agent. Demandez à un administrateur de vous l'attribuer.<div className="mt-3"><Link to="/" className="ink-btn bg-fg-yellow text-ink">Retour à l'accueil</Link></div></div></div>
  );

  const list = rows ?? [];
  return (
    <div className="fg-agent" data-open={ticket ? "true" : "false"}>
      <aside className="fg-agent-list" aria-label="Demandes d'assistance">
        <div className="fg-agent-title"><Headset className="size-4" /><h1>Espace Agent</h1><span className="fg-pill fg-pill-on num">{list.filter((r) => r.status === "waiting").length} en attente</span></div>
        {list.length === 0 && <p className="p-4 text-center text-xs text-muted-foreground">Aucune demande pour le moment.</p>}
        {list.map((r) => (
          <button key={r.id} type="button" onClick={() => void navigate({ to: ".", search: { ticket: r.id } })} className={cn("fg-agent-item", r.id === ticket && "is-current")}>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-bold">{r.player_name}</span>
              <span className="block truncate text-[11px] text-muted-foreground">{r.subject || "Sans message"}</span>
            </span>
            <span className={cn("fg-pill", r.status === "waiting" && "fg-pill-alert", r.status === "assigned" && "fg-pill-on")}>
              {r.status === "waiting" ? "En attente" : r.status === "assigned" ? (r.mine ? "À vous" : `Agent ${r.agent_name ?? ""}`) : r.status === "closed" ? "Terminé" : "IA"}
            </span>
          </button>
        ))}
      </aside>

      <section className="fg-agent-thread" aria-label="Conversation">
        {!current ? <div className="fg-empty"><strong>Choisissez une demande</strong>La conversation s'affiche ici.</div> : (
          <>
            <header className="fg-agent-head">
              <button type="button" onClick={() => void navigate({ to: ".", search: {} })} aria-label="Retour à la liste" className="fg-iconbtn !size-9 lg:!hidden"><ArrowLeft className="size-4" /></button>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 truncate text-[13px] font-bold"><User className="size-3.5 shrink-0" />{current.player_name}</div>
                <div className="num flex items-center gap-1.5 truncate text-[11px] text-muted-foreground"><Phone className="size-3 shrink-0" />{current.player_phone || "Téléphone non renseigné"}</div>
              </div>
              {current.status === "assigned" && current.mine && <button type="button" disabled={busy} onClick={() => void run("support_close", { _ticket: current.id }, "Ticket terminé")} className="fg-chip"><CheckCircle2 className="size-3.5" />Terminer</button>}
            </header>
            <ChatThread msgs={msgs} side="agent" />
            <div className="fg-support-foot">
              {current.status === "closed" ? <p className="py-2 text-center text-xs text-muted-foreground">Ticket terminé.</p>
                : current.status === "assigned" && current.mine ? <Composer value={input} onChange={setInput} onSend={() => void reply()} disabled={busy} placeholder="Répondre au joueur…" />
                : current.status === "assigned" ? <p className="py-2 text-center text-xs text-muted-foreground">Pris en charge par l'agent {current.agent_name}.</p>
                : <button type="button" disabled={busy} onClick={() => void run("support_take", { _ticket: current.id }, "Ticket pris en charge")} className="ink-btn w-full bg-fg-green text-ink"><Headset className="size-4" />Prendre en charge</button>}
              <p className="pt-1.5 text-center text-[10px] text-muted-foreground">Le joueur voit uniquement votre pseudo d'agent.</p>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
