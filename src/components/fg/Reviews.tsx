import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { useSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { DEMO_REVIEWS_50 } from "@/lib/demo-reviews";
import { DEMO_REVIEWS_MORE } from "@/lib/demo-reviews-more";

type Review = { id: string; author: string; rating: number; body: string; created_at: string; is_demo: boolean; status?: string };
/** 50 demonstration reviews (src/lib/demo-reviews.ts), always labelled "Exemple fictif" in the UI. */
export const DEMO_REVIEWS: Review[] = [...DEMO_REVIEWS_50, ...DEMO_REVIEWS_MORE];

const Stars = ({ n }: { n: number }) => <span className="flex">{[1, 2, 3, 4, 5].map((i) => <Star key={i} className={cn("size-3.5", i <= n ? "fill-amber text-amber" : "text-muted-foreground")} />)}</span>;

export function Reviews() {
  const { comments } = useSettings();
  const { session, profile } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["comments"], queryFn: async () => {
    const { data } = await db.from("comments").select("id, author, rating, body, created_at, is_demo, status").eq("status", "visible").order("created_at", { ascending: false }).limit(30);
    return (data ?? []) as Review[];
  } });
  const [body, setBody] = useState("");
  const [rating, setRating] = useState(5);
  const send = useMutation({
    mutationFn: async () => {
      const { error } = await db.from("comments").insert({ user_id: session!.user.id, author: (profile?.display_name ?? "Joueur").slice(0, 40), rating, body: body.trim() });
      if (error) throw error;
    },
    onSuccess: () => { setBody(""); toast.success("Merci ! Votre avis sera publié après modération."); void qc.invalidateQueries({ queryKey: ["comments"] }); },
    onError: () => toast.error("Envoi impossible pour le moment."),
  });
  if (!comments.enabled) return null;
  const list = [...(q.data ?? []), ...(comments.show_demo ? DEMO_REVIEWS : [])];
  return (
    <section className="space-y-2">
      {comments.show_demo && <p className="px-1 text-[10px] text-muted-foreground">Les avis marqués « Exemple fictif » sont des données de démonstration, pas de vrais avis clients.</p>}
      {list.length === 0 && <div className="rounded-xl border bg-card p-4 text-center text-xs text-muted-foreground">Pas encore d'avis.</div>}
      {list.length > 0 && <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {list.map((r, i) => (
          <article key={r.id} className={cn("w-64 shrink-0 rounded-xl border p-3 [content-visibility:auto] [contain-intrinsic-size:150px_256px]", r.rating >= 4 ? "bg-gain/5 border-gain/30" : r.rating === 3 ? "bg-amber/5 border-amber/30" : "bg-loss/5 border-loss/30", i % 3 === 1 && "rounded-3xl")}>
            <div className="flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold">{r.author}</span><Stars n={r.rating} /></div>
            <p className="mt-1.5 text-xs leading-relaxed">{r.body}</p>
            <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
              <span>{new Date(r.created_at).toLocaleDateString("fr-FR")}</span>
              {r.is_demo && <span className="rounded-full bg-muted px-1.5 py-0.5">Exemple fictif</span>}
            </div>
          </article>
        ))}
      </div>}
      {session && (
        <div className="rounded-xl border bg-card p-3">
          <div className="mb-2 flex items-center gap-1">{[1, 2, 3, 4, 5].map((i) => <button key={i} aria-label={`${i} étoiles`} onClick={() => setRating(i)}><Star className={cn("size-5", i <= rating ? "fill-amber text-amber" : "text-muted-foreground")} /></button>)}</div>
          <textarea value={body} onChange={(e) => setBody(e.target.value.slice(0, 600))} placeholder="Votre avis…" className="h-20 w-full rounded-md border bg-background p-2 text-sm outline-hidden focus:border-primary" />
          <button disabled={body.trim().length < 3 || send.isPending} onClick={() => send.mutate()} className="press bg-grad-primary mt-2 h-10 w-full rounded-lg text-sm font-bold disabled:opacity-40">Publier mon avis</button>
        </div>
      )}
    </section>
  );
}
