import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, ArrowUp, History, Headset, Plus } from "lucide-react";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { askAssistant } from "@/lib/assistant.functions";
import { localAnswer } from "@/lib/assistant-local";
import { sfx } from "@/lib/sfx";
import { notifyTeam, POLL_MS, statusLabel, TICKET_COLS, WAIT_NOTICE_MS, type SupportMsg, type Ticket } from "@/lib/support";
import fox from "@/assets/hero-fox.webp";
import AnimatedCloud from "@/components/AnimatedCloud";
import "@/components/AnimatedCloud.css";

export const Route = createFileRoute("/assistant")({
  head: () => ({ meta: [{ title: "Assistance — Free Gain" }, { name: "robots", content: "noindex" }] }),
  component: AssistantPage,
});

const GREETING = "Bonjour, je suis **Foxy**. Une question sur un pari, un jeu, un dépôt ou un retrait ? Si vous préférez une personne, touchez « Parler à un agent ».";
const WAIT_TEXT = "Nos agents sont tous occupés en ce moment, mais votre demande est bien en file. Vous pouvez rester ici ou revenir plus tard : la réponse arrivera dans cette conversation.";

function AssistantPage() {
  const { session } = useAuth();
  const uid = session?.user.id;
  const qc = useQueryClient();
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [picked, setPicked] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const end = useRef<HTMLDivElement>(null);
  const seen = useRef<number | null>(null);

  const tickets = useQuery({
    queryKey: ["support-tickets", uid], enabled: !!uid, refetchInterval: POLL_MS,
    queryFn: async (): Promise<Ticket[]> => { const { data } = await db.from("support_tickets").select(TICKET_COLS).eq("user_id", uid!).order("created_at", { ascending: false }).limit(30); return (data ?? []) as Ticket[]; },
  });
  const list = tickets.data ?? [];
  useEffect(() => { // reprend la conversation en cours au premier chargement
    if (picked || !tickets.data) return;
    setPicked(true);
    const open = tickets.data.find((t) => t.status !== "closed");
    if (open) setTicketId(open.id);
  }, [tickets.data, picked]);
  const ticket = list.find((t) => t.id === ticketId) ?? null;
  const status = ticket?.status ?? "ai";

  const msgsQ = useQuery({
    queryKey: ["support-msgs", ticketId], enabled: !!ticketId, refetchInterval: POLL_MS,
    queryFn: async (): Promise<SupportMsg[]> => { const { data } = await db.from("support_messages").select("id, ticket_id, sender, body, created_at").eq("ticket_id", ticketId!).order("id"); return (data ?? []) as SupportMsg[]; },
  });
  const msgs = ticketId ? (msgsQ.data ?? []) : [];

  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs.length, busy, status]);
  useEffect(() => { // petit son quand un agent écrit
    const last = msgs[msgs.length - 1];
    if (!last) { seen.current = null; return; }
    if (seen.current !== null && last.id !== seen.current && last.sender === "agent") sfx("notify");
    seen.current = last.id;
  }, [msgs]);
  useEffect(() => { if (status !== "waiting") return; const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, [status]);
  const waitedMs = status === "waiting" && ticket?.escalated_at ? now - new Date(ticket.escalated_at).getTime() : 0;

  const refresh = () => { void qc.invalidateQueries({ queryKey: ["support-tickets", uid] }); void qc.invalidateQueries({ queryKey: ["support-msgs"] }); };
  const ensureTicket = async (subject: string): Promise<string> => {
    if (ticketId && ticket && ticket.status !== "closed") return ticketId;
    const { data, error } = await db.rpc("support_start", { _subject: subject });
    if (error) throw error;
    setTicketId(data as string);
    return data as string;
  };

  const send = async () => {
    const q = input.trim();
    if (!q || busy) return;
    setBusy(true); setInput("");
    try {
      const askAi = !ticket || ticket.status === "ai" || ticket.status === "closed";
      const id = await ensureTicket(q);
      const { error } = await db.rpc("support_post", { _ticket: id, _body: q, _sender: "user" });
      if (error) throw error;
      refresh();
      if (askAi) {
        const prev = ticket && ticket.status !== "closed" ? msgs.filter((m) => m.sender === "user" || m.sender === "ai").map((m) => ({ role: m.sender === "ai" ? "assistant" as const : "user" as const, content: m.body })) : [];
        let text = "";
        try { text = (await askAssistant({ data: { messages: [...prev, { role: "user" as const, content: q }].slice(-20) } })).text; } catch { /* repli local */ }
        if (!text) text = localAnswer(q, [...prev].reverse().find((m) => m.role === "assistant")?.content);
        await db.rpc("support_post", { _ticket: id, _body: text, _sender: "ai" });
      }
    } catch (e) {
      setInput(q);
      toast.error("Message non envoyé", { description: (e as { message?: string })?.message ?? "Réessayez dans un instant." });
    } finally { setBusy(false); refresh(); }
  };

  const toAgent = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const id = await ensureTicket("Demande d'un agent");
      const { error } = await db.rpc("support_escalate", { _ticket: id });
      if (error) throw error;
      void notifyTeam(id);
      refresh();
    } catch (e) { toast.error("Demande impossible", { description: (e as { message?: string })?.message ?? "Réessayez dans un instant." }); }
    finally { setBusy(false); }
  };

  const finish = async () => { if (!ticketId) return; await db.rpc("support_close_mine", { _ticket: ticketId }); refresh(); };
  const fresh = async () => { if (ticket && ticket.status === "ai") await db.rpc("support_close_mine", { _ticket: ticket.id }); setTicketId(null); setHistory(false); refresh(); };
  const canWrite = status !== "closed";

  return (
    <div className="mx-auto flex h-[calc(100dvh-13rem)] min-h-[440px] w-full max-w-xl flex-col overflow-hidden rounded-2xl border-2 border-edge bg-cream text-ink">
      <div className="flex shrink-0 items-center gap-3 border-b-2 border-edge bg-ink px-3 py-3 text-cream">
        <Link to="/profile" aria-label="Retour" className="flex size-10 shrink-0 items-center justify-center rounded-full"><ArrowLeft className="size-5" /></Link>
        <AnimatedCloud size={56} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-base font-extrabold">{status === "active" && ticket?.agent_name ? ticket.agent_name : "Assistance"}</div>
          <div className="truncate text-xs text-cream/75">{ticket ? statusLabel(ticket) : "Assistant IA"}</div>
        </div>
        <button type="button" aria-label="Historique des conversations" onClick={() => setHistory(true)} className="flex size-11 shrink-0 items-center justify-center rounded-full"><History className="size-5" /></button>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 py-4">
        <Bubble who="ai" body={GREETING} />
        {msgs.map((m) => <Bubble key={m.id} who={m.sender} body={m.body} agent={ticket?.agent_name} />)}
        {status === "waiting" && waitedMs >= WAIT_NOTICE_MS && <Bubble who="system" body={WAIT_TEXT} />}
        {busy && <div className="flex gap-1 py-2">{[0, 1, 2].map((d) => <span key={d} className="size-2 animate-bounce rounded-full bg-ink motion-reduce:animate-none" style={{ animationDelay: `${d * 120}ms` }} />)}</div>}
        {status === "closed" && <div className="text-center text-xs text-muted-foreground">Conversation terminée.</div>}
        <div ref={end} />
      </div>

      <div className="flex shrink-0 gap-2 overflow-x-auto border-t-2 border-edge px-3 pb-1 pt-2">
        {(status === "ai" || status === "closed") && <button type="button" onClick={status === "closed" ? () => void fresh() : toAgent} disabled={busy} className="press inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border-2 border-edge bg-fg-yellow px-3 py-2 text-xs font-bold text-ink disabled:opacity-50">{status === "closed" ? <><Plus className="size-4" />Nouvelle conversation</> : <><Headset className="size-4" />Parler à un agent</>}</button>}
        {status === "ai" && ["Comment déposer ?", "Comment retirer ?", "Mon bonus"].map((s) => <button key={s} type="button" onClick={() => setInput(s)} className="press min-h-11 shrink-0 rounded-full border-2 border-edge bg-card px-3 py-2 text-xs font-semibold text-foreground">{s}</button>)}
        {(status === "waiting" || status === "active") && <button type="button" onClick={() => void finish()} className="press min-h-11 shrink-0 rounded-full border-2 border-edge bg-card px-3 py-2 text-xs font-semibold text-foreground">Terminer la conversation</button>}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="flex shrink-0 items-end gap-2 p-3">
        <textarea rows={1} value={input} disabled={!canWrite} onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
          aria-label="Votre message" placeholder={canWrite ? "Écrivez votre message…" : "Conversation terminée"}
          className="max-h-28 min-h-12 min-w-0 flex-1 resize-none rounded-2xl border-2 border-edge bg-card px-3 py-3 text-base outline-none focus-visible:ring-2 disabled:opacity-50" />
        <button type="submit" disabled={busy || !input.trim() || !canWrite} aria-label="Envoyer" className="ink-btn size-12 shrink-0 bg-fg-yellow !p-0 text-ink disabled:opacity-40"><ArrowUp className="size-5" /></button>
      </form>

      <Drawer open={history} onOpenChange={setHistory}>
        <DrawerContent className="mx-auto flex max-h-[80dvh] w-full max-w-xl flex-col rounded-t-[28px] border-2 border-edge bg-cream text-ink">
          <DrawerTitle className="px-4 pt-4 font-display text-lg font-extrabold">Mes conversations</DrawerTitle>
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-3">
            <button type="button" onClick={() => void fresh()} className="press ink-card flex min-h-12 w-full items-center gap-2 p-3 text-sm font-bold"><Plus className="size-4" />Nouvelle conversation</button>
            {list.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">Aucune conversation pour le moment.</p>}
            {list.map((t) => (
              <button key={t.id} type="button" onClick={() => { setTicketId(t.id); setHistory(false); }} className={`press ink-card block w-full p-3 text-left ${t.id === ticketId ? "!bg-fg-yellow" : ""}`}>
                <div className="truncate text-sm font-bold">{t.subject ?? "Conversation"}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">{new Date(t.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} · {statusLabel(t)}</div>
              </button>
            ))}
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}

function Bubble({ who, body, agent }: { who: SupportMsg["sender"]; body: string; agent?: string | null }) {
  if (who === "user") return <div className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-sm border-2 border-edge bg-ink px-4 py-3 text-sm leading-relaxed text-cream">{body}</div>;
  if (who === "system") return <div className="mx-auto max-w-[90%] rounded-xl bg-card px-3 py-2 text-center text-xs text-muted-foreground">{body}</div>;
  return (
    <div className="flex items-start gap-2">
      {who === "ai" ? <img src={fox} alt="" className="mt-0.5 size-8 shrink-0 rounded-full border-2 border-edge object-cover" /> : <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-fg-yellow text-xs font-bold">{(agent ?? "A").slice(0, 1)}</span>}
      <div className="min-w-0 max-w-[88%] break-words rounded-2xl rounded-tl-sm border-2 border-edge bg-card px-4 py-3 text-sm leading-relaxed text-foreground">
        {who === "agent" && agent && <div className="mb-0.5 text-[11px] font-bold">{agent}</div>}
        <div className="prose prose-sm max-w-none"><ReactMarkdown>{body}</ReactMarkdown></div>
      </div>
    </div>
  );
}
