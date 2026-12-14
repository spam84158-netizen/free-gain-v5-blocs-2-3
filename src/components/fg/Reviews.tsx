import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquarePlus, Send, Star } from "lucide-react";
import { toast } from "sonner";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { useSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { DEMO_REVIEWS_50 } from "@/lib/demo-reviews";
import { DEMO_REVIEWS_MORE } from "@/lib/demo-reviews-more";

type Review = { id: string; author: string; rating: number; body: string; created_at: string; is_demo: boolean; status?: string };
export const DEMO_REVIEWS: Review[] = [...DEMO_REVIEWS_50, ...DEMO_REVIEWS_MORE];

const Stars = ({ n }: { n: number }) => <span className="flex shrink-0">{[1, 2, 3, 4, 5].map((i) => <Star key={i} className={cn("size-3", i <= n ? "fill-fg-yellow text-ink" : "text-muted-foreground/40")} />)}</span>;

export function Reviews() {
  const { comments } = useSettings();
  const { session, profile } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["comments"], queryFn: async () => {
    const { data } = await db.from("comments").select("id, author, rating, body, created_at, is_demo, status").eq("status", "visible").order("created_at", { ascending: false }).limit(30);
    return (data ?? []) as Review[];
  } });
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [rating, setRating] = useState(5);
  const send = useMutation({
    mutationFn: async () => {
      const { error } = await db.from("comments").insert({ user_id: session!.user.id, author: (profile?.display_name ?? "Joueur").slice(0, 40), rating, body: body.trim() });
      if (error) throw error;
    },
    onSuccess: () => { setBody(""); setOpen(false); toast.success("Merci ! Votre avis sera publié après modération."); void qc.invalidateQueries({ queryKey: ["comments"] }); },
    onError: () => toast.error("Envoi impossible pour le moment."),
  });
  if (!comments.enabled) return null;
  const list = [...(q.data ?? []), ...(comments.show_demo ? DEMO_REVIEWS : [])];
  return (
    <section className="space-y-4">
      {list.length === 0 && <div className="fg-empty bg-cream px-4 py-6 text-center text-sm text-muted-foreground">Pas encore d'avis.</div>}
      {list.length > 0 && <div className="no-scrollbar flex snap-x snap-proximity items-start gap-4 overflow-x-auto px-0.5 pb-2">
        {list.slice(0, 24).map((r) => (
          <article key={r.id} className="ink-card w-64 shrink-0 snap-start bg-cream p-4 text-ink">
            <div className="flex items-center justify-between gap-1"><span className="truncate font-display text-sm font-bold">{r.author}</span><Stars n={r.rating} /></div>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{r.body}</p>
            {r.is_demo && <div className="mt-4 inline-flex rounded-full border-2 border-edge px-2 py-1 text-[10px] font-semibold text-muted-foreground">Avis d'exemple (fictif)</div>}
          </article>
        ))}
      </div>}
      {session && !open && (
        <button onClick={() => setOpen(true)} className="ink-btn w-full gap-2 bg-fg-yellow text-sm text-ink">
          <MessageSquarePlus className="size-4" />Donner mon avis
        </button>
      )}
      {session && open && (
        <div className="ink-card bg-cream p-4 text-ink">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">{[1, 2, 3, 4, 5].map((i) => <button key={i} aria-label={`${i} étoiles`} onClick={() => setRating(i)} aria-pressed={rating === i} className="press flex size-11 items-center justify-center rounded-full border-2 border-edge bg-card aria-pressed:bg-fg-yellow"><Star className={cn("size-4", i <= rating ? "fill-fg-yellow text-ink" : "text-muted-foreground/40")} /></button>)}</div>
            <button onClick={() => setOpen(false)} className="min-h-11 rounded-full px-3 text-xs font-bold text-muted-foreground">Annuler</button>
          </div>
          <div className="flex items-end gap-2">
            <textarea autoFocus rows={2} value={body} onChange={(e) => setBody(e.target.value.slice(0, 600))} placeholder="Votre avis…" aria-label="Votre avis" className="min-h-24 min-w-0 flex-1 resize-none rounded-2xl border-2 border-edge bg-card px-3 py-3 text-base outline-hidden focus-visible:ring-2 focus-visible:ring-edge sm:text-sm" />
            <button aria-label="Publier mon avis" disabled={body.trim().length < 3 || send.isPending} onClick={() => send.mutate()} className="ink-btn size-12 shrink-0 bg-fg-yellow !p-0 text-ink disabled:opacity-40"><Send className="size-4" /></button>
          </div>
        </div>
      )}
    </section>
  );
}
