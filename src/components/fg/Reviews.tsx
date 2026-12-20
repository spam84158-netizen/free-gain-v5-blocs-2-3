import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquarePlus, Send, Star } from "lucide-react";
import { toast } from "sonner";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { useSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";

type Review = { id: string; author: string; rating: number; body: string; created_at: string; is_demo: boolean; status?: string };

const Stars = ({ n }: { n: number }) => <span className="flex shrink-0">{[1, 2, 3, 4, 5].map((i) => <Star key={i} className={cn("size-3", i <= n ? "fill-fg-yellow text-ink" : "text-muted-foreground/40")} />)}</span>;

/**
 * Commentaires fictifs, signalés par une petite étiquette « fictif ». Ils sont générés à partir du jour :
 * chaque jour de nouveaux commentaires apparaissent (4 à 7 par jour, sur les 30 derniers jours).
 */
const NAMES = ["Koffi", "Aïcha", "Moussa", "Fatou", "Yao", "Awa", "Ibrahim", "Mariam", "Kader", "Nadia", "Serge", "Aminata", "Didier", "Rokia", "Jean", "Estelle", "Ousmane", "Ange", "Brice", "Salif", "Edwige", "Hervé", "Binta", "Yannick", "Sali", "Wilfried", "Carine", "Dramane", "Prisca", "Landry", "Gisèle", "Souleymane", "Tatiana", "Boubacar", "Flora", "Armel", "Kady", "Ismaël", "Nelly", "Cédric"];
const INITIALS = "ABCDEFGHIJKLMNOPRSTVYZ";
const OPENINGS = [
  "Application fluide, les jeux se lancent vite.", "Interface claire, même sur mon petit téléphone.", "Le jeu de l'avion est mon préféré.", "Le Plinko est vraiment sympa avec les sons.",
  "Le dépôt s'est fait sans problème.", "Les paris sportifs sont faciles à suivre.", "J'adore l'ambiance du casino.", "Le support répond vite quand on a une question.",
  "La roue et la roulette sont bien animées.", "Le bonus quotidien est une bonne idée.", "Site rapide, pas de blocage.", "Les jeux sont amusants et le design est très beau.",
  "Je joue surtout le soir après le travail.", "Mon ami m'a fait découvrir le site, je ne regrette pas.", "Les cotes sont bien lisibles.", "J'aime voir les autres joueurs en direct.",
  "Les mines et la tour sont mes jeux du moment.", "Facile à utiliser dès la première connexion.", "Belle application, rien à dire sur l'affichage.", "Le pénalty est très bien fait, on s'y croit.",
];
const CLOSINGS = [
  "Je recommande.", "Il faut jouer avec modération !", "Merci à l'équipe.", "Je reviens chaque jour.", "Bonne continuation.",
  "J'aimerais encore plus de jeux.", "Rien à redire pour l'instant.", "Je l'ai montré à mes amis.", "Continuez comme ça.", "Pratique sur mobile.",
  "Les sons rendent les parties plus vivantes.", "Je joue de petites mises pour le plaisir.", "À essayer.", "Une bonne surprise.", "Très satisfait pour le moment.",
  "Content de mon expérience.", "Simple et rapide.", "Le site est agréable à parcourir.", "Je donne 5 étoiles.", "Merci pour les mises à jour régulières.",
];
const DAY = 86_400_000;
/** Petit générateur pseudo-aléatoire : même jour = mêmes commentaires, jour suivant = nouveaux. */
const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function fictives(now: number): (Review & { fictive?: boolean })[] {
  const today = Math.floor(now / DAY);
  const out: (Review & { fictive?: boolean })[] = [];
  for (let d = 0; d < 30; d++) {
    const day = today - d;
    const r = rng(day * 7919 + 13);
    const n = 4 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]!;
      const u = r();
      // d === 0 : seulement les commentaires déjà « publiés » depuis le début de la journée.
      const at = day * DAY + Math.floor(r() * DAY);
      if (at > now) continue;
      out.push({ id: `fictif-${day}-${k}`, author: `${pick(NAMES)} ${pick([...INITIALS])}.`, rating: u < 0.7 ? 5 : u < 0.95 ? 4 : 3, body: `${pick(OPENINGS)} ${pick(CLOSINGS)}`, created_at: new Date(at).toISOString(), is_demo: true, fictive: true });
    }
  }
  return out;
}
const when = (iso: string, now: number) => {
  const d = Math.floor(now / DAY) - Math.floor(new Date(iso).getTime() / DAY);
  return Number.isNaN(d) ? "" : d <= 0 ? "Aujourd'hui" : d === 1 ? "Hier" : `Il y a ${d} j`;
};

/** Avis réels des joueurs, publiés après modération, complétés de commentaires fictifs clairement signalés. */
export function Reviews() {
  const { comments } = useSettings();
  const showTag = comments.show_fiction_labels === true;
  const { session, profile } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["comments"], queryFn: async () => {
    const { data } = await db.from("comments").select("id, author, rating, body, created_at, is_demo, status").eq("status", "visible").eq("is_demo", false).order("created_at", { ascending: false }).limit(30);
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
  const real = (q.data ?? []).filter((r) => !r.is_demo);
  const now = Date.now();
  const list = useMemo(() => [...real, ...fictives(now - (now % 60_000))].sort((x, y) => y.created_at.localeCompare(x.created_at)), [real.length, Math.floor(now / 60_000)]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!comments.enabled) return null;
  return (
    <section className="space-y-4">
      {list.length === 0 && <div className="fg-empty bg-cream px-4 py-6 text-center text-sm text-muted-foreground">Pas encore d'avis.</div>}
      {list.length > 0 && <div className="no-scrollbar flex snap-x snap-proximity items-start gap-4 overflow-x-auto px-0.5 pb-2">
        {list.slice(0, 40).map((r) => (
          <article key={r.id} className="ink-card w-64 shrink-0 snap-start bg-cream p-4 text-ink">
            <div className="flex items-center justify-between gap-1"><span className="truncate font-display text-sm font-bold">{r.author}{showTag && (r as Review & { fictive?: boolean }).fictive && <span className="ml-1.5 align-middle text-[9px] font-normal opacity-40">fictif</span>}</span><Stars n={r.rating} /></div>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{r.body}</p>
            <div className="mt-2 text-[10px] text-muted-foreground/70">{when(r.created_at, now)}</div>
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
