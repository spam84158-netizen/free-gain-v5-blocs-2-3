import { useEffect, useRef, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import { ArrowUp, Headset } from "lucide-react";
import fox from "@/assets/hero-fox.webp";
import { cn } from "@/lib/utils";

export type SupportMsg = { id: number | string; sender: "user" | "ai" | "agent" | "system"; body: string; agent_name?: string | null; created_at?: string };

const time = (s?: string) => (s ? new Date(s).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "");

/** Trois points animés : quelqu'un écrit ou la demande est en attente. */
export function TypingDots({ className }: { className?: string }) {
  return <span className={cn("fg-typing", className)} aria-hidden="true"><i /><i /><i /></span>;
}

/**
 * Fil de discussion partagé par la page Assistance (joueur) et l'Espace Agent.
 * `side` indique qui regarde : ses propres messages sont à droite.
 */
export function ChatThread({ msgs, side, busy, footer }: { msgs: SupportMsg[]; side: "user" | "agent"; busy?: boolean; footer?: ReactNode }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs.length, busy, footer]);
  return (
    <div className="fg-chat" role="log" aria-live="polite">
      {msgs.map((m) => {
        if (m.sender === "system") return <div key={m.id} className="fg-chat-sys">{m.body}</div>;
        const mine = m.sender === side;
        const label = m.sender === "agent" ? `Agent : ${m.agent_name ?? "Support"}` : m.sender === "ai" ? "Foxy · IA" : side === "agent" ? "Joueur" : "";
        return (
          <div key={m.id} className={cn("fg-chat-row", mine && "fg-chat-row-me")}>
            {!mine && (m.sender === "ai"
              ? <img src={fox} alt="" className="fg-chat-avatar object-cover" />
              : <span className="fg-chat-avatar bg-fg-green text-ink"><Headset className="size-3.5" /></span>)}
            <div className={cn("fg-bubble", mine ? "fg-bubble-me" : "fg-bubble-them")}>
              {!mine && label && <div className="fg-bubble-who">{label}</div>}
              <div className="fg-bubble-body"><ReactMarkdown>{m.body}</ReactMarkdown></div>
              <div className="fg-bubble-time num">{time(m.created_at)}</div>
            </div>
          </div>
        );
      })}
      {busy && <div className="fg-chat-row"><img src={fox} alt="" className="fg-chat-avatar object-cover" /><div className="fg-bubble fg-bubble-them"><TypingDots /></div></div>}
      {footer}
      <div ref={end} />
    </div>
  );
}

export function Composer({ value, onChange, onSend, disabled, placeholder }: { value: string; onChange: (v: string) => void; onSend: () => void; disabled?: boolean; placeholder: string }) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSend(); }} className="fg-composer">
      <textarea
        rows={1} value={value} onChange={(e) => onChange(e.target.value)} maxLength={2000}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); onSend(); } }}
        aria-label={placeholder} placeholder={placeholder}
      />
      <button type="submit" disabled={disabled || !value.trim()} aria-label="Envoyer"><ArrowUp className="size-4" strokeWidth={2.6} /></button>
    </form>
  );
}
