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

const Stars = ({ n }: { n: number }) => <span className="flex shrink-0">{[1, 2, 3, 4, 5].map((i) => <Star key={i} className={cn("size-2.5", i <= n ? "fill-amber text-amber" : "text-muted-foreground/40")} />)}</span>;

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
    <section className="space-y-2">
      {list.length === 0 && <div className="rounded-xl border bg-card px-3 py-3 text-center text-xs text-muted-foreground">Pas encore d'avis.</div>}
      {list.length > 0 && <div className="no-scrollbar flex items-start gap-1.5 overflow-x-auto pb-0.5">
        {list.slice(0, 24).map((r) => (
          <article key={r.id} className="w-60 shrink-0 rounded-2xl border-2 bg-card p-4">
            <div className="flex items-center justify-between gap-1"><span className="truncate text-[11px] font-semibold">{r.author}</span><Stars n={r.rating} /></div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{r.body}</p>
            {r.is_demo && <div className="mt-3 rounded-md border px-2 py-1 text-[11px] text-muted-foreground">Avis d'exemple (fictif)</div>}
          </article>
        ))}
      </div>}
      {session && !open && (
        <button onClick={() => setOpen(true)} className="press flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border bg-card text-xs font-medium text-muted-foreground">
          <MessageSquarePlus className="size-4" />Donner mon avis
        </button>
      )}
      {session && open && (
        <div className="rounded-xl border bg-card p-2.5">
          <div className="mb-1.5 flex items-center justify-between">
            <div className="flex items-center gap-0.5">{[1, 2, 3, 4, 5].map((i) => <button key={i} aria-label={`${i} étoiles`} onClick={() => setRating(i)} aria-pressed={rating === i} className="flex size-11 items-center justify-center rounded-lg border"><Star className={cn("size-4", i <= rating ? "fill-amber text-amber" : "text-muted-foreground/40")} /></button>)}</div>
            <button onClick={() => setOpen(false)} className="text-[11px] text-muted-foreground">Annuler</button>
          </div>
          <div className="flex items-end gap-2">
            <textarea autoFocus rows={2} value={body} onChange={(e) => setBody(e.target.value.slice(0, 600))} placeholder="Votre avis…" aria-label="Votre avis" className="min-h-0 min-w-0 flex-1 resize-none rounded-md border bg-background px-2 py-1.5 text-xs outline-hidden focus:border-primary" />
            <button aria-label="Publier mon avis" disabled={body.trim().length < 3 || send.isPending} onClick={() => send.mutate()} className="press bg-grad-primary flex size-9 shrink-0 items-center justify-center rounded-lg disabled:opacity-40"><Send className="size-4" /></button>
          </div>
        </div>
      )}
    </section>
  );
}
