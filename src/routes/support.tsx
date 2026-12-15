import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Headset, History, Plus, ChevronDown } from "lucide-react";
import fox from "@/assets/hero-fox.webp";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { sfx } from "@/lib/sfx";
import { supportChat, supportRequestHuman } from "@/lib/support.functions";
import { ChatThread, Composer, TypingDots, type SupportMsg } from "@/components/fg/SupportChat";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/support")({
  head: () => ({ meta: [
    { title: "Assistance — Free Gain" },
    { name: "description", content: "Posez votre question à l'assistant Free Gain ou parlez à un agent." },
    { property: "og:title", content: "Assistance — Free Gain" },
    { property: "og:description", content: "Assistant et agents Free Gain, dans une seule conversation." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Support,
});

type Ticket = { id: string; subject: string; status: "ai" | "waiting" | "assigned" | "closed"; agent_name: string | null; human_requested_at: string | null; updated_at: string };
const HELLO: SupportMsg = { id: "hello", sender: "ai", body: "Bonjour, je suis **Foxy**. Posez votre question : dépôt, retrait, pari, jeu ou compte." };
const SUGGESTIONS = ["Comment retirer ?", "Quels sont les frais ?", "Quand faut-il une pièce d'identité ?", "Comment parrainer ?"];
/** Délai (ms) avant le second message d'attente : entre 15 et 20 secondes. */
const STILL_WAITING_MS = 18_000;
const STATUS_LABEL: Record<Ticket["status"], string> = { ai: "Assistant", waiting: "En attente", assigned: "Avec un agent", closed: "Terminé" };

function Support() {
  const { session } = useAuth();
  const uid = session?.user.id;
  const chatFn = useServerFn(supportChat);
  const humanFn = useServerFn(supportRequestHuman);

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<SupportMsg[]>([HELLO]);
  /** false tant que la base n'a pas les tables d'assistance : la conversation n'est pas enregistrée. */
  const [saved, setSaved] = useState(true);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [stillWaiting, setStillWaiting] = useState(false);
  const lastAgentMsg = useRef<number | null>(null);

  const ticket = tickets.find((t) => t.id === ticketId) ?? null;
  const status: Ticket["status"] = ticket?.status ?? "ai";

  const loadTickets = useCallback(async () => {
    if (!uid) return;
    const { data, error } = await db.from("support_tickets").select("id, subject, status, agent_name, human_requested_at, updated_at").eq("user_id", uid).order("updated_at", { ascending: false }).limit(30);
    if (error) { setSaved(false); return null; }
    const list = (data ?? []) as Ticket[];
    setTickets(list);
    return list;
  }, [uid]);

  const loadMsgs = useCallback(async (id: string) => {
    const { data, error } = await db.from("support_messages").select("id, sender, body, agent_name, created_at").eq("ticket_id", id).order("id", { ascending: true }).limit(300);
    if (error) return;
    const list = (data ?? []) as SupportMsg[];
    const lastAgent = [...list].reverse().find((m) => m.sender === "agent");
    if (lastAgent && typeof lastAgent.id === "number") {
      if (lastAgentMsg.current !== null && lastAgent.id > lastAgentMsg.current) sfx("notify");
      lastAgentMsg.current = lastAgent.id;
    } else if (lastAgentMsg.current === null) lastAgentMsg.current = 0;
    setMsgs(list.length ? list : [HELLO]);
  }, []);

  // Ouverture : on reprend la conversation en cours, sinon une nouvelle.
  useEffect(() => {
    void loadTickets().then((list) => {
      const open = list?.find((t) => t.status !== "closed");
      if (open) { setTicketId(open.id); void loadMsgs(open.id); }
    });
  }, [loadTickets, loadMsgs]);

  // Suivi en direct : réponses de l'agent et changement d'état.
  useEffect(() => {
    if (!ticketId || !saved) return;
    const t = setInterval(() => { if (document.visibilityState === "visible") { void loadMsgs(ticketId); void loadTickets(); } }, status === "ai" ? 8000 : 3000);
    return () => clearInterval(t);
  }, [ticketId, saved, status, loadMsgs, loadTickets]);

  // Second message d'attente après 15–20 s sans agent.
  useEffect(() => {
    setStillWaiting(false);
    if (status !== "waiting") return;
    const since = ticket?.human_requested_at ? Date.now() - new Date(ticket.human_requested_at).getTime() : 0;
    const t = setTimeout(() => setStillWaiting(true), Math.max(0, STILL_WAITING_MS - since));
    return () => clearTimeout(t);
  }, [status, ticket?.human_requested_at]);

  const send = async (text = input) => {
    const q = text.trim();
    if (!q || busy || status === "closed") return;
    const mine: SupportMsg = { id: `l-${Date.now()}`, sender: "user", body: q, created_at: new Date().toISOString() };
    const before = msgs;
    setMsgs([...before, mine]); setInput(""); setBusy(status === "ai");
    try {
      const history = before.filter((m) => m.id !== "hello" && (m.sender === "user" || m.sender === "ai")).slice(-12).map((m) => ({ role: m.sender === "ai" ? "assistant" as const : "user" as const, content: m.body }));
      const r = await chatFn({ data: { ticketId, message: q, history } });
      setSaved(r.saved);
      if (r.saved && r.ticketId) { setTicketId(r.ticketId); await Promise.all([loadMsgs(r.ticketId), loadTickets()]); }
      else if (r.reply) setMsgs((m) => [...m, { id: `a-${Date.now()}`, sender: "ai", body: r.reply!, created_at: new Date().toISOString() }]);
    } catch {
      setMsgs(before); setInput(q);
      toast.error("Message non envoyé", { description: "Vérifiez votre connexion puis réessayez." });
    } finally { setBusy(false); }
  };

  const askHuman = async () => {
    if (asking) return;
    setAsking(true);
    try {
      const r = await humanFn({ data: { ticketId } });
      if (!r.ok) { toast.error("Les agents ne sont pas joignables pour le moment.", { description: "Réessayez dans quelques minutes." }); return; }
      sfx("notify");
      const list = await loadTickets();
      const open = list?.find((t) => t.status !== "closed");
      if (open) { setTicketId(open.id); await loadMsgs(open.id); }
    } catch { toast.error("Demande non envoyée", { description: "Vérifiez votre connexion puis réessayez." }); }
    finally { setAsking(false); }
  };

  const openTicket = (t: Ticket) => { lastAgentMsg.current = null; setTicketId(t.id); setShowHistory(false); setMsgs([]); void loadMsgs(t.id); };
  const startNew = () => { lastAgentMsg.current = null; setTicketId(null); setMsgs([HELLO]); setShowHistory(false); };

  const headline = status === "assigned" ? `Agent : ${ticket?.agent_name ?? "Support"}` : status === "waiting" ? "En attente d'un agent..." : status === "closed" ? "Conversation terminée" : "Foxy · Assistant";
  const waitingNote = status === "waiting" && (
    <div className="fg-chat-wait" role="status">
      <TypingDots />
      <span>{stillWaiting ? "Votre demande est toujours en attente, un agent va vous répondre dans un instant." : "En attente d'un agent..."}</span>
    </div>
  );

  return (
    <div className="fg-support">
      <header className="fg-support-head">
        {status === "assigned"
          ? <span className="fg-support-avatar bg-fg-green text-ink"><Headset className="size-5" /></span>
          : <img src={fox} alt="" className="fg-support-avatar object-cover" />}
        <div className="min-w-0 flex-1">
          <h1 className="truncate">{headline}</h1>
          <p className="truncate">{status === "ai" ? "Réponse immédiate · un agent sur demande" : status === "assigned" ? "Un membre de l'équipe vous répond ici" : status === "waiting" ? "L'équipe a été prévenue" : "Ouvrez une nouvelle conversation"}</p>
        </div>
        <button type="button" onClick={() => setShowHistory((v) => !v)} aria-expanded={showHistory} aria-label="Historique des conversations" className="fg-iconbtn !size-9"><History className="size-4" /></button>
        <button type="button" onClick={startNew} aria-label="Nouvelle conversation" className="fg-iconbtn !size-9"><Plus className="size-4" /></button>
      </header>

      {showHistory && (
        <section className="fg-support-history" aria-label="Historique des conversations">
          {tickets.length === 0 && <p className="px-3 py-3 text-xs text-muted-foreground">Aucune conversation enregistrée.</p>}
          {tickets.map((t) => (
            <button key={t.id} type="button" onClick={() => openTicket(t)} className={cn(t.id === ticketId && "is-current")}>
              <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold">{t.subject || "Conversation"}</span><span className="num block text-[11px] text-muted-foreground">{new Date(t.updated_at).toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span></span>
              <span className={cn("fg-pill", t.status === "closed" ? "" : "fg-pill-on")}>{STATUS_LABEL[t.status]}</span>
              <ChevronDown className="size-4 -rotate-90 opacity-50" />
            </button>
          ))}
        </section>
      )}

      <ChatThread msgs={msgs} side="user" busy={busy} footer={waitingNote || undefined} />

      <div className="fg-support-foot">
        {status === "ai" && (
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-2">
            <button type="button" onClick={() => void askHuman()} disabled={asking} className="fg-chip fg-chip-strong"><Headset className="size-3.5" />{asking ? "Envoi…" : "Parler à un agent"}</button>
            {SUGGESTIONS.map((s) => <button key={s} type="button" onClick={() => void send(s)} disabled={busy} className="fg-chip">{s}</button>)}
          </div>
        )}
        {status === "closed"
          ? <button type="button" onClick={startNew} className="ink-btn w-full bg-fg-yellow text-ink">Nouvelle conversation</button>
          : <Composer value={input} onChange={setInput} onSend={() => void send()} disabled={busy} placeholder={status === "ai" ? "Écrivez votre question…" : "Écrivez à l'agent…"} />}
        {!saved && <p className="pt-1.5 text-center text-[10px] text-muted-foreground">Conversation non enregistrée pour le moment.</p>}
      </div>
    </div>
  );
}
