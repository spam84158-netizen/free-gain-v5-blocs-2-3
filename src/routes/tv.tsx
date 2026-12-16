import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { History, Radio, Tv } from "lucide-react";
import { getTvCatalog } from "@/lib/tv.functions";
import { STATUS_LABEL, matchName, startLabel, thumbOf, type TvStream } from "@/lib/tv";
import { TvPlayer } from "@/components/fg/TvPlayer";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/tv")({
  head: () => ({ meta: [
    { title: "FREE GAIN TV — Football en direct gratuit" },
    { name: "description", content: "Regardez gratuitement des matchs de football diffusés officiellement, directement dans Free Gain." },
    { property: "og:title", content: "FREE GAIN TV" },
    { property: "og:description", content: "Football en direct, gratuit, sans quitter Free Gain." },
  ] }),
  component: TvPage,
});

function Crest({ name, logo, size = 28 }: { name: string | null; logo: string | null; size?: number }) {
  const [bad, setBad] = useState(false);
  const initials = (name ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  if (logo && !bad) return <img src={logo} alt="" width={size} height={size} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBad(true)} className="shrink-0 object-contain" style={{ width: size, height: size }} />;
  return <span aria-hidden className="flex shrink-0 items-center justify-center rounded-full border-2 border-edge bg-muted font-display text-[10px] font-extrabold" style={{ width: size, height: size }}>{initials}</span>;
}

function StatusBadge({ s, small }: { s: TvStream["status"]; small?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full font-extrabold tracking-wider", small ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]",
      s === "live" ? "bg-fg-red text-white" : s === "upcoming" ? "bg-fg-yellow text-ink" : "bg-muted text-foreground")}>
      {s === "live" && <span className="size-1.5 animate-pulse rounded-full bg-white" />}{s === "live" ? "LIVE" : STATUS_LABEL[s]}
    </span>
  );
}

const score = (s: TvStream) => (s.score_home != null && s.score_away != null ? `${s.score_home} – ${s.score_away}` : null);

function MatchCard({ s, active, onPick }: { s: TvStream; active: boolean; onPick: (s: TvStream) => void }) {
  return (
    <button type="button" onClick={() => onPick(s)} aria-pressed={active} aria-label={`${matchName(s)}, ${STATUS_LABEL[s.status]}`}
      className={cn("press w-[188px] shrink-0 snap-start overflow-hidden rounded-2xl border-2 bg-card text-left", active ? "border-edge" : "border-line")} style={active ? { boxShadow: "0 3px 0 var(--fg-red)" } : undefined}>
      <div className="relative aspect-video w-full bg-muted">
        <img src={s.poster_url || thumbOf(s.video_id)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" className="size-full object-cover" />
        <span className="absolute left-1.5 top-1.5"><StatusBadge s={s.status} small /></span>
      </div>
      <div className="space-y-1 p-2.5">
        <div className="flex items-center gap-1.5">
          {s.home_name && s.away_name ? (<><Crest name={s.home_name} logo={s.home_logo} size={20} /><Crest name={s.away_name} logo={s.away_logo} size={20} /></>) : null}
          <span className="num ml-auto text-[11px] font-bold text-muted-foreground">{score(s) ?? ""}</span>
        </div>
        <div className="line-clamp-2 text-[13px] font-bold leading-tight">{matchName(s)}</div>
        <div className="truncate text-[11px] text-muted-foreground">{s.competition || s.channel_title || "Football"} · {s.status === "live" ? "En cours" : startLabel(s.starts_at)}</div>
      </div>
    </button>
  );
}

function Rail({ title, icon, items, activeId, onPick }: { title: string; icon: React.ReactNode; items: TvStream[]; activeId?: string | undefined; onPick: (s: TvStream) => void }) {
  if (!items.length) return null;
  return (
    <section aria-label={title} className="space-y-2">
      <h2 className="flex items-center gap-2 px-4 font-display text-lg font-extrabold">{icon}{title}<span className="num text-xs font-bold text-muted-foreground">{items.length}</span></h2>
      <div className="no-scrollbar flex snap-x gap-3 overflow-x-auto px-4 pb-2">{items.map((s) => <MatchCard key={s.id} s={s} active={s.id === activeId} onPick={onPick} />)}</div>
    </section>
  );
}

function TvPage() {
  const fetchCatalog = useServerFn(getTvCatalog);
  const q = useQuery({ queryKey: ["tv", "catalog"], queryFn: () => fetchCatalog(), refetchInterval: 60_000, staleTime: 30_000 });
  const streams = useMemo(() => q.data?.streams ?? [], [q.data]);

  const live = useMemo(() => streams.filter((s) => s.status === "live"), [streams]);
  const upcoming = useMemo(() => streams.filter((s) => s.status === "upcoming").sort((a, b) => (a.starts_at ?? "9").localeCompare(b.starts_at ?? "9")), [streams]);
  const replays = useMemo(() => streams.filter((s) => s.status === "finished"), [streams]);

  const [selId, setSelId] = useState<string | null>(null);
  const [userPicked, setUserPicked] = useState(false); // lecture automatique uniquement après un toucher de l'utilisateur
  const history = useRef<string[]>([]);
  const top = useRef<HTMLDivElement>(null);

  const selected = streams.find((s) => s.id === selId) ?? live[0] ?? upcoming[0] ?? replays[0] ?? null;

  // Si le match affiché disparaît du catalogue, on retombe sur le premier disponible.
  useEffect(() => { if (selId && !streams.some((s) => s.id === selId)) setSelId(null); }, [streams, selId]);

  const pick = useCallback((s: TvStream) => {
    if (selected && selected.id !== s.id) history.current.push(selected.id);
    setSelId(s.id);
    setUserPicked(true);
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selected]);

  const back = () => {
    while (history.current.length) {
      const id = history.current.pop()!;
      if (streams.some((s) => s.id === id)) { setSelId(id); setUserPicked(true); return; }
    }
  };

  return (
    <div className="space-y-5 pb-8">
      <div ref={top} className="scroll-mt-20 space-y-3 px-4 pt-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 font-display text-[26px] font-extrabold leading-none tracking-tight"><Tv className="size-6" />FREE GAIN <span className="rounded-lg bg-fg-red px-1.5 text-white">TV</span></h1>
          {live.length > 0 && <span className="eyebrow-chip"><span className="fg-live-dot" />{live.length} en direct</span>}
        </div>

        {selected ? (
          <>
            <TvPlayer videoId={selected.video_id} autoplay={userPicked} title={matchName(selected)} />
            <div className="ink-card space-y-2 p-3">
              <div className="flex items-center gap-2"><StatusBadge s={selected.status} /><span className="truncate text-xs font-semibold text-muted-foreground">{selected.competition || selected.channel_title || "Football"}</span></div>
              <div className="flex items-center gap-2">
                {selected.home_name && selected.away_name ? (
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <Crest name={selected.home_name} logo={selected.home_logo} />
                    <span className="min-w-0 truncate text-sm font-extrabold">{selected.home_name}</span>
                    <span className="num mx-1 shrink-0 text-base font-extrabold">{score(selected) ?? "vs"}</span>
                    <span className="min-w-0 truncate text-sm font-extrabold">{selected.away_name}</span>
                    <Crest name={selected.away_name} logo={selected.away_logo} />
                  </div>
                ) : <span className="min-w-0 flex-1 truncate text-sm font-extrabold">{matchName(selected)}</span>}
              </div>
              {selected.status !== "live" && <div className="text-xs text-muted-foreground">{selected.status === "upcoming" ? `Coup d'envoi : ${startLabel(selected.starts_at)}` : "Rediffusion autorisée par le diffuseur"}</div>}
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={back} disabled={!history.current.length} className="press h-9 rounded-full border-2 border-edge bg-card px-3 text-xs font-bold disabled:opacity-40">← Match précédent</button>
              </div>
            </div>
          </>
        ) : (
          <div className="fg-empty" role="status">
            <strong>{q.isLoading ? "Chargement…" : "Aucune diffusion officielle pour le moment"}</strong>
            {q.isLoading ? "" : q.data?.error ?? "Les matchs diffusés gratuitement apparaîtront ici dès qu'un direct officiel sera disponible. Aucun match fictif n'est affiché."}
          </div>
        )}
      </div>

      <Rail title="En direct" icon={<Radio className="size-5 text-loss" />} items={live} activeId={selected?.id} onPick={pick} />
      <Rail title="Prochains matchs" icon={<Tv className="size-5" />} items={upcoming} activeId={selected?.id} onPick={pick} />
      <Rail title="Rediffusions" icon={<History className="size-5" />} items={replays} activeId={selected?.id} onPick={pick} />

      {streams.length > 0 && <p className="px-4 text-[11px] leading-snug text-muted-foreground">Diffusions officielles proposées par leurs diffuseurs et lues dans le lecteur YouTube. Tous les matchs ne sont pas disponibles gratuitement ; la disponibilité peut varier selon votre pays.</p>}
    </div>
  );
}
