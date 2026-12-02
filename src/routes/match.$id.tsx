import { createFileRoute, Link } from "@tanstack/react-router";
import { useMatches } from "@/lib/use-matches";
import { useState } from "react";
import { ArrowLeft, Star } from "lucide-react";
import { matchById, marketsFor, leagueOf, type Match } from "@/lib/sports";
import { Crest } from "@/components/fg/Crest";
import { OddButton } from "@/components/fg/OddButton";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/match/$id")({
  loader: ({ params }) => { const m = matchById(params.id); return m ? { title: `${m.home.name} – ${m.away.name}` } : null; },
  head: ({ loaderData }) => ({ meta: [
    { title: loaderData ? `${loaderData.title} — cotes | Free Gain` : "Match | Free Gain" },
    { name: "description", content: "Tous les marchés : 1X2, double chance, score exact, buts, handicaps, mi-temps." },
    { property: "og:title", content: loaderData ? `${loaderData.title} — Free Gain` : "Match — Free Gain" },
    { property: "og:description", content: "Plus de 100 marchés sur ce match." },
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

function MatchView({ m }: { m: Match }) {
  const lg = leagueOf(m.leagueId, m);
  const markets = marketsFor(m);
  const groups = ["Tous", ...Array.from(new Set(markets.map((x) => x.group)))];
  const [g, setG] = useState("Tous");
  const [fav, setFav] = useState(false);
  const name = `${m.home.name} – ${m.away.name}`;
  const stats = [["Possession", 54, 46], ["Tirs", 11, 7], ["Tirs cadrés", 5, 3], ["Corners", 6, 2], ["Cartons", 1, 3]] as const;

  return (
    <div>
      <div className="grid grid-cols-[auto_1fr_auto] border-b">
        <Link to="/sports" className="flex items-center border-r px-3" aria-label="Retour"><ArrowLeft className="size-4" /></Link>
        <div className="flex items-center justify-center gap-2 py-3 text-xs text-muted-foreground"><img src={lg.logo} alt="" className="size-4 object-contain" />{lg.name}</div>
        <button onClick={() => setFav(!fav)} aria-label="Favori" className="border-l px-3"><Star className={cn("size-4", fav && "fill-amber text-amber")} /></button>
      </div>
      <div className="crossmarks m-3 grid grid-cols-3 items-center rounded-lg border bg-card p-4 text-center">
        {[m.home, null, m.away].map((t, k) => t ? (
          <div key={k} className="flex flex-col items-center gap-2"><Crest src={t.logo} alt={t.name} size={52} /><span className="text-xs font-medium">{t.name}</span></div>
        ) : (
          <div key="s">
            {m.live ? <><div className="num font-display text-3xl font-bold">{m.score![0]} : {m.score![1]}</div><div className="num mt-1 text-xs text-loss">● {m.minute}'</div></> : <><div className="num text-2xl font-semibold">{m.time}</div><div className="eyebrow mt-1">Aujourd'hui</div></>}
          </div>
        ))}
      </div>
      {m.live && (
        <div className="mx-3 mb-3 space-y-2 rounded-lg border p-3">
          <div className="eyebrow">Statistiques</div>
          {stats.map(([k, a, b]) => (
            <div key={k} className="text-xs">
              <div className="mb-1 flex justify-between"><span className="num">{a}</span><span className="text-muted-foreground">{k}</span><span className="num">{b}</span></div>
              <div className="flex h-1 gap-0.5"><div className="rounded-l bg-primary" style={{ flex: a }} /><div className="rounded-r bg-sky" style={{ flex: b }} /></div>
            </div>
          ))}
        </div>
      )}
      <div className="sticky top-[49px] z-20 flex gap-1.5 overflow-x-auto border-y bg-background px-3 py-2 no-scrollbar">
        {groups.map((x) => (
          <button key={x} onClick={() => setG(x)} className={cn("shrink-0 rounded-full border px-3 py-1.5 text-xs", g === x ? "border-foreground bg-foreground text-background" : "text-muted-foreground")}>{x}</button>
        ))}
      </div>
      {markets.filter((x) => g === "Tous" || x.group === g).map((mk) => (
        <section key={mk.key} className="border-b px-3 py-3">
          <div className="mb-2 text-sm font-semibold">{mk.name}</div>
          <div className={cn("grid gap-1.5", mk.cols === 3 ? "grid-cols-3" : "grid-cols-2")}>
            {mk.options.map((o) => (
              <OddButton key={o.label} label={o.label} sel={{ id: `${m.id}-${mk.key}-${o.label}`, matchId: m.id, market: mk.name, label: o.label, odd: o.odd, matchName: name }} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
