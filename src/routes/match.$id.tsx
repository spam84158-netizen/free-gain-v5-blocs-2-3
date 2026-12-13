import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ArrowLeft, ExternalLink, Star } from "lucide-react";
import { matchById, marketsFor, leagueOf, type Match } from "@/lib/sports";
import { useMatches } from "@/lib/use-matches";
import { getMatchDetails } from "@/lib/match-details.functions";
import { Crest } from "@/components/fg/Crest";
import { OddButton } from "@/components/fg/OddButton";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/match/$id")({
  loader: ({ params }) => { const m = matchById(params.id); return m ? { title: `${m.home.name} – ${m.away.name}` } : null; },
  head: ({ loaderData }) => ({ meta: [
    { title: loaderData ? `${loaderData.title} — cotes | Free Gain` : "Match | Free Gain" },
    { name: "description", content: "Marchés, statistiques, forme et confrontations du match." },
  ] }),
  component: MatchPage,
});

function MatchPage() {
  const { id } = Route.useParams();
  const { list } = useMatches();
  const m = list.find((x) => x.id === id) ?? matchById(id);
  if (!m) return <div className="p-8 text-center text-sm text-muted-foreground">Chargement du match… <Link to="/sports" className="mt-3 block text-primary underline">Retour aux matchs</Link></div>;
  return <MatchView m={m} />;
}

const TABS = [["odds", "Paris"], ["live", "Direct"], ["stats", "Stats"], ["h2h", "Confrontations"]] as const;

function MatchView({ m }: { m: Match }) {
  const lg = leagueOf(m.leagueId, m);
  const markets = marketsFor(m);
  const groups = ["Tous", ...Array.from(new Set(markets.map((x) => x.group)))];
  const [g, setG] = useState("Tous");
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("odds");
  const [fav, setFav] = useState(false);
  const name = `${m.home.name} – ${m.away.name}`;
  const fetchDetails = useServerFn(getMatchDetails);
  const details = useQuery({
    queryKey: ["match-details", m.id],
    enabled: tab !== "odds" && !!m.espnLeague,
    queryFn: () => fetchDetails({ data: { id: m.id, league: m.espnLeague ?? "0", home: m.home.name, away: m.away.name } }),
    refetchInterval: m.live ? 30_000 : false,
    staleTime: 20_000,
  });
  const d = details.data;

  return (
    <div className="fg-content-page">
      <div className="grid grid-cols-[auto_1fr_auto] border-b">
        <Link to="/sports" className="flex items-center border-r px-3" aria-label="Retour"><ArrowLeft className="size-4" /></Link>
        <div className="flex items-center justify-center gap-2 py-3 text-xs text-muted-foreground">{lg.logo && <img src={lg.logo} alt="" className="size-4 object-contain" />}{lg.name}</div>
        <button onClick={() => setFav(!fav)} aria-label="Favori" className="border-l px-3"><Star className={cn("size-4", fav && "fill-amber text-amber")} /></button>
      </div>
      <div className="crossmarks m-3 grid grid-cols-3 items-center rounded-lg border bg-card p-4 text-center">
        {[m.home, null, m.away].map((t, k) => t ? (
          <div key={k} className="flex flex-col items-center gap-2"><Crest src={t.logo} alt={t.name} size={52} /><span className="text-xs font-medium">{t.name}</span></div>
        ) : (
          <div key="s">
            {m.live && m.score ? <><div className="num font-display text-3xl font-bold">{m.score[0]} : {m.score[1]}</div><div className="num mt-1 text-xs text-loss">● {m.minute}'</div></> : <><div className="num text-2xl font-semibold">{m.time}</div><div className="eyebrow mt-1">{m.day === "today" ? "Aujourd'hui" : m.day === "tomorrow" ? "Demain" : "Après-demain"}</div></>}
          </div>
        ))}
      </div>

      <div className="flex border-b">
        {TABS.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={cn("relative flex-1 px-1 py-2.5 text-xs", tab === k ? "font-semibold text-foreground" : "text-muted-foreground")}>
            {l}{k === "live" && m.live && <span className="ml-1 inline-block size-1.5 animate-pulse rounded-full bg-loss align-middle" />}
            {tab === k && <span className="absolute inset-x-2 bottom-0 h-0.5 bg-primary" />}
          </button>
        ))}
      </div>

      {tab === "odds" && <>
        {m.oddsFrom === "maison" && <div className="border-b bg-primary/5 px-3 py-1.5 text-[11px] text-muted-foreground">Cotes Free Gain · comprises entre 1,02 et 9</div>}
        <div className="sticky top-[49px] z-20 flex gap-1.5 overflow-x-auto border-b bg-background px-3 py-2 no-scrollbar">
          {groups.map((x) => (
            <button key={x} onClick={() => setG(x)} className={cn("shrink-0 rounded-full border px-3 py-1.5 text-xs", g === x ? "border-foreground bg-foreground text-background" : "text-muted-foreground")}>{x}</button>
          ))}
        </div>
        {!markets.length && <div className="p-8 text-center text-sm text-muted-foreground">Les cotes ne sont pas encore disponibles pour cette rencontre.</div>}
        {markets.filter((x) => g === "Tous" || x.group === g).map((mk) => (
          <section key={mk.key} className="border-b px-3 py-3">
            <div className="mb-2 text-sm font-semibold">{mk.name}</div>
            <div className={cn("grid gap-1.5", mk.cols === 3 ? "grid-cols-3" : "grid-cols-2")}>
              {mk.options.map((o) => (
                <OddButton key={o.label} label={o.label} sel={{ id: `${m.id}-${mk.key}-${o.label}`, matchId: m.id, market: mk.name, label: o.label, odd: o.odd ?? 0, matchName: name }} />
              ))}
            </div>
          </section>
        ))}
      </>}

      {tab !== "odds" && details.isLoading && <div className="p-8 text-center text-sm text-muted-foreground">Chargement…</div>}
      {tab !== "odds" && !details.isLoading && !d && <div className="p-8 text-center text-sm text-muted-foreground">Informations indisponibles pour ce match pour le moment.</div>}

      {tab === "live" && (
        <div className="space-y-3 p-3">
          {m.live ? <div className="rounded-lg border bg-card p-3 text-center"><div className="num text-2xl font-bold">{m.score?.[0]} : {m.score?.[1]}</div><div className="num text-xs text-loss">● {m.minute}' · mis à jour toutes les 30 s</div></div>
            : <div className="rounded-lg border bg-card p-3 text-center text-sm text-muted-foreground">Le match n'a pas encore commencé ({m.time}).</div>}
          {d?.events.length ? <div className="overflow-hidden rounded-lg border">{d.events.map((e, i) => (
            <div key={i} className="flex items-center gap-2 border-b px-3 py-2 text-xs last:border-b-0">
              <span className="num w-9 shrink-0 text-muted-foreground">{e.minute}</span>
              <span className="font-medium">{e.type}</span>
              <span className="min-w-0 flex-1 truncate text-muted-foreground">{e.text}</span>
              {e.side && <span className="text-[10px] text-muted-foreground">{e.side === "home" ? m.home.name : m.away.name}</span>}
            </div>))}</div> : null}
          {m.url && <a href={m.url} target="_blank" rel="noopener noreferrer" className="press flex h-11 items-center justify-center gap-2 rounded-lg border text-sm"><ExternalLink className="size-4" />Suivre le match sur ESPN</a>}
        </div>
      )}

      {tab === "stats" && d && (
        <div className="space-y-4 p-3">
          <div className="grid grid-cols-2 gap-2 text-center text-xs">
            {([["home", m.home.name], ["away", m.away.name]] as const).map(([k, n]) => (
              <div key={k} className="rounded-lg border bg-card p-2"><div className="mb-1 truncate font-medium">{n}</div>
                <div className="flex justify-center gap-1">{d.form[k].length ? d.form[k].map((r, i) => <span key={i} className={cn("flex size-6 items-center justify-center rounded text-[11px] font-bold text-white", r === "W" ? "bg-gain" : r === "D" ? "bg-muted-foreground" : "bg-loss")}>{r === "W" ? "V" : r === "D" ? "N" : "D"}</span>) : <span className="text-muted-foreground">Forme indisponible</span>}</div></div>
            ))}
          </div>
          {d.stats.length ? <div className="space-y-2.5">{d.stats.map((s) => {
            const a = parseFloat(s.home) || 0, b = parseFloat(s.away) || 0, t = a + b || 1;
            return <div key={s.label}><div className="mb-1 flex justify-between text-xs"><span className="num font-semibold">{s.home}</span><span className="text-muted-foreground">{s.label}</span><span className="num font-semibold">{s.away}</span></div>
              <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full"><div className="bg-primary" style={{ width: `${(a / t) * 100}%` }} /><div className="bg-muted-foreground/40" style={{ width: `${(b / t) * 100}%` }} /></div></div>;
          })}</div> : <div className="text-center text-sm text-muted-foreground">Les statistiques apparaissent quand le match commence.</div>}
        </div>
      )}

      {tab === "h2h" && d && (
        d.h2h.length ? <div className="p-3"><div className="overflow-hidden rounded-lg border">{d.h2h.map((x, i) => (
          <div key={i} className="flex items-center gap-2 border-b px-3 py-2.5 text-xs last:border-b-0">
            <span className="num w-20 shrink-0 text-muted-foreground">{x.date}</span>
            <span className="min-w-0 flex-1 truncate">{x.home} <b className="num mx-1">{x.score}</b> {x.away}</span>
          </div>))}</div></div>
          : <div className="p-8 text-center text-sm text-muted-foreground">Aucune confrontation récente disponible.</div>
      )}
    </div>
  );
}
