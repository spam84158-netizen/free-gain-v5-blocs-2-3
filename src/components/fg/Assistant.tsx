import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { askAssistant } from "@/lib/assistant.functions";
import { localAnswer } from "@/lib/assistant-local";
import { ArrowUp } from "lucide-react";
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
      <DrawerContent className="mx-auto h-[82vh] max-w-md border-t bg-popover">
        <DrawerTitle className="sr-only">Assistant Foxy</DrawerTitle>
        <div className="flex items-center gap-3 border-b px-4 py-3">
          <img src={fox} alt="" className="size-9 rounded-md border object-cover" />
          <div className="flex-1">
            <div className="text-sm font-semibold">Foxy · Assistant</div>
            <div className="text-[11px] text-muted-foreground">{offline ? "Réponses automatiques (IA indisponible)" : "Assistant IA"}</div>
          </div>
          <span className="rounded-full border border-gain/40 bg-gain/10 px-2 py-0.5 text-[10px] text-gain">En ligne</span>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {msgs.map((m, i) => m.role === "user" ? (
            <div key={i} className="ml-auto max-w-[80%] rounded-lg bg-foreground px-3 py-2 text-sm text-background">{m.content}</div>
          ) : (
            <div key={i} className="prose prose-sm max-w-[90%] text-sm leading-relaxed text-foreground [&_strong]:text-foreground"><ReactMarkdown>{m.content}</ReactMarkdown></div>
          ))}
          {busy && <div className="flex gap-1 py-2">{[0, 1, 2].map((d) => <span key={d} className="size-1.5 animate-bounce rounded-full bg-muted-foreground" style={{ animationDelay: `${d * 120}ms` }} />)}</div>}
          <div ref={end} />
        </div>
        <div className="flex gap-2 overflow-x-auto border-t px-3 pt-2 no-scrollbar">
          {["Comment déposer ?", "À quoi sert la batterie ?", "Comment marche le quiz ?", "Comment retirer ?"].map((s) => (
            <button key={s} onClick={() => setInput(s)} className="shrink-0 rounded-full border px-3 py-1 text-xs text-muted-foreground">{s}</button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-end gap-2 p-3">
          <textarea ref={ta} rows={1} value={input} onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder="Écrivez votre question…" className="max-h-28 min-h-11 flex-1 resize-none rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary" />
          <button type="submit" disabled={busy || !input.trim()} aria-label="Envoyer" className="press flex size-11 items-center justify-center rounded-lg bg-primary text-primary-foreground disabled:opacity-40"><ArrowUp className="size-5" /></button>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
