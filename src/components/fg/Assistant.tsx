import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { askAssistant } from "@/lib/assistant.functions";
import { localAnswer } from "@/lib/assistant-local";
import { ArrowUp, X } from "lucide-react";
import fox from "@/assets/hero-fox.webp";

type M = { role: "user" | "assistant"; content: string };

export function Assistant({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [msgs, setMsgs] = useState<M[]>([{ role: "assistant", content: "Bonjour, je suis **Foxy**. Une question sur un pari, un jeu ou un dépôt ?" }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const ta = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, busy]);
  useEffect(() => { if (open) setTimeout(() => ta.current?.focus(), 250); }, [open]);

  const send = async () => {
    const q = input.trim();
    if (!q || busy) return;
    const next = [...msgs, { role: "user" as const, content: q }];
    setMsgs(next); setInput(""); setBusy(true);
    try {
      // On réessaie l'IA à chaque question : une coupure passagère ne bloque plus l'assistant pour toute la session.
      const { text } = await askAssistant({ data: { messages: next.slice(1) } });
      setOffline(!text);
      setMsgs([...next, { role: "assistant", content: text || localAnswer(q, [...msgs].reverse().find((m) => m.role === "assistant")?.content) }]);
    } catch {
      setOffline(true);
      setMsgs([...next, { role: "assistant", content: localAnswer(q, [...msgs].reverse().find((m) => m.role === "assistant")?.content) }]);
    } finally { setBusy(false); ta.current?.focus(); }
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="mx-auto flex h-[92dvh] w-full max-w-full flex-col overflow-hidden rounded-t-[28px] border-2 border-edge bg-cream text-ink sm:max-w-xl">
        <DrawerTitle className="sr-only">Assistant Foxy</DrawerTitle>
        <div className="flex shrink-0 flex-wrap items-center gap-3 border-b-2 border-edge bg-ink px-4 py-4 text-cream">
          <img src={fox} alt="" className="size-12 rounded-full border-2 border-cream object-cover" />
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-lg font-extrabold">Foxy · Assistant</div>
            <div className="text-xs text-cream/75">{offline ? "Réponses automatiques (IA indisponible)" : "Assistant IA"}</div>
          </div>
          <button type="button" aria-label="Fermer l’assistant" onClick={() => onOpenChange(false)} className="ink-btn size-11 shrink-0 bg-cream !p-0 text-ink"><X className="size-4" /></button>
          <span className="shrink-0 rounded-full border-2 border-edge bg-fg-yellow px-2.5 py-1 text-[10px] font-bold text-ink">En ligne</span>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3 py-5 sm:px-4">
          {msgs.map((m, i) => m.role === "user" ? (
            <div key={i} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-sm border-2 border-edge bg-ink px-4 py-3 text-sm leading-relaxed text-cream">{m.content}</div>
          ) : (
            <div key={i} className="flex items-start gap-2"><img src={fox} alt="" className="mt-0.5 size-8 shrink-0 rounded-full border-2 border-edge object-cover" /><div className="min-w-0 max-w-[88%] break-words rounded-2xl rounded-tl-sm border-2 border-edge bg-card px-4 py-3 text-sm leading-relaxed text-foreground shadow-card [&_li]:ml-4 [&_ol]:list-decimal [&_p+p]:mt-2 [&_strong]:font-semibold [&_ul]:list-disc"><ReactMarkdown>{m.content}</ReactMarkdown></div></div>
          ))}
          {busy && <div className="flex gap-1 py-2">{[0, 1, 2].map((d) => <span key={d} className="size-2 animate-bounce rounded-full bg-ink motion-reduce:animate-none" style={{ animationDelay: `${d * 120}ms` }} />)}</div>}
          <div ref={end} />
        </div>
        <div className="no-scrollbar flex shrink-0 gap-2 overflow-x-auto border-t-2 border-edge px-3 pb-2 pt-3">
          {["Comment déposer ?", "À quoi sert la batterie ?", "Comment marche le quiz ?", "Comment retirer ?"].map((s) => (
            <button key={s} onClick={() => setInput(s)} className="press min-h-11 shrink-0 rounded-full border-2 border-edge bg-card px-3 py-2 text-xs font-semibold text-foreground">{s}</button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex shrink-0 items-end gap-2 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <textarea ref={ta} rows={1} value={input} onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            aria-label="Votre question à Foxy" placeholder="Écrivez votre question…" className="max-h-28 min-h-12 min-w-0 flex-1 resize-none rounded-2xl border-2 border-edge bg-card px-3 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-edge sm:text-sm" />
          <button type="submit" disabled={busy || !input.trim()} aria-label="Envoyer" className="ink-btn size-12 shrink-0 bg-fg-yellow !p-0 text-ink disabled:opacity-40"><ArrowUp className="size-5" /></button>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
