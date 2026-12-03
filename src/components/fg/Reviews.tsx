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

const Stars = ({ n }: { n: number }) => <span className="flex shrink-0">{[1, 2, 3, 4, 5].map((i) => <Star key={i} className={cn("size-3", i <= n ? "fill-amber text-amber" : "text-muted-foreground/40")} />)}</span>;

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
      {list.length > 0 && <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {list.map((r) => (
          <article key={r.id} className="w-52 shrink-0 rounded-xl border bg-card px-3 py-2 [content-visibility:auto] [contain-intrinsic-size:96px_208px]">
            <div className="flex items-center justify-between gap-2"><span className="truncate text-xs font-semibold">{r.author}</span><Stars n={r.rating} /></div>
            <p className="mt-1 line-clamp-3 text-[11px] leading-snug text-muted-foreground">{r.body}</p>
            <div className="mt-1.5 text-[10px] text-muted-foreground/70">{new Date(r.created_at).toLocaleDateString("fr-FR")}</div>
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
            <div className="flex items-center gap-0.5">{[1, 2, 3, 4, 5].map((i) => <button key={i} aria-label={`${i} étoiles`} onClick={() => setRating(i)} className="p-0.5"><Star className={cn("size-4", i <= rating ? "fill-amber text-amber" : "text-muted-foreground/40")} /></button>)}</div>
            <button onClick={() => setOpen(false)} className="text-[11px] text-muted-foreground">Annuler</button>
          </div>
          <div className="flex items-end gap-2">
            <textarea autoFocus rows={2} value={body} onChange={(e) => setBody(e.target.value.slice(0, 600))} placeholder="Votre avis…" className="min-h-0 flex-1 resize-none rounded-md border bg-background px-2 py-1.5 text-xs outline-hidden focus:border-primary" />
            <button aria-label="Publier mon avis" disabled={body.trim().length < 3 || send.isPending} onClick={() => send.mutate()} className="press bg-grad-primary flex size-9 shrink-0 items-center justify-center rounded-lg disabled:opacity-40"><Send className="size-4" /></button>
          </div>
        </div>
      )}
    </section>
  );
}
