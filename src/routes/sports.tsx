import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { leaguesIn, flag } from "@/lib/sports";
import { useMatches } from "@/lib/use-matches";
import { MatchRow } from "@/components/fg/MatchRow";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/sports")({
  head: () => ({ meta: [
    { title: "Paris sportifs — Free Gain" },
    { name: "description", content: "Rencontres de football réelles, scores et recherche par équipe." },
    { property: "og:title", content: "Paris sportifs — Free Gain" },
    { property: "og:description", content: "Rencontres de football réelles et recherche de matchs." },
  ] }),
  component: Sports,
});

const tabs = [["today", "Aujourd'hui"], ["live", "Live"], ["tomorrow", "Demain"], ["after", "Après-demain"], ["best", "Meilleures cotes"]] as const;

function Sports() {
  const [tab, setTab] = useState<(typeof tabs)[number][0]>("today");
  const [query, setQuery] = useState("");
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const { list: matches, real } = useMatches();
  const list = matches.filter((m) => {
    const byTab = tab === "live" ? m.live : tab === "tomorrow" ? m.day === "tomorrow" : tab === "after" ? m.day === "after" : tab === "best" ? !!m.odds && Math.max(...m.odds) > 4 : m.day === "today";
    const haystack = `${m.home.name} ${m.away.name} ${m.league?.name ?? m.leagueId}`.toLocaleLowerCase();
    return byTab && haystack.includes(query.trim().toLocaleLowerCase());
  });
  return (
    <div className="fg-content-page">
      <div className="border-b bg-background px-3 py-2">
        <label className="flex h-10 items-center gap-2 rounded-xl border bg-card px-3">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher une équipe ou un match" aria-label="Rechercher un match" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
          {query && <button type="button" onClick={() => setQuery("")} className="text-xs text-muted-foreground">Effacer</button>}
        </label>
      </div>
      <div className="sticky top-[49px] z-20 flex overflow-x-auto border-b bg-background no-scrollbar">
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={cn("relative shrink-0 px-4 py-3 text-sm", tab === k ? "font-semibold text-foreground" : "text-muted-foreground")}>
            {l}{k === "live" && <span className="num ml-1 rounded bg-loss/15 px-1 text-[10px] text-loss">{matches.filter((m) => m.live).length}</span>}
            {tab === k && <span className="absolute inset-x-3 bottom-0 h-0.5 bg-primary" />}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2 px-3 py-2 text-[11px] text-muted-foreground"><span className={cn("size-1.5 rounded-full", real ? "animate-pulse bg-gain" : "bg-amber")} />{real ? "Rencontres récupérées auprès du fournisseur de données" : "Source de matchs indisponible — aucune rencontre fictive affichée"}</div>
      {leaguesIn(list).map((l) => {
        const ms = list.filter((m) => m.leagueId === l.id);
        if (!ms.length) return null;
        return (
          <section key={l.id}>
            <button onClick={() => setClosed({ ...closed, [l.id]: !closed[l.id] })} className="flex w-full items-center gap-2 border-b bg-card px-3 py-2.5 text-left">
              {l.logo ? <img src={l.logo} alt="" loading="lazy" className="size-5 object-contain" /> : <span className="size-5" />}
              {l.cc !== "eu" && <img src={flag(l.cc)} alt="" className="h-3 w-4 rounded-[2px] object-cover" />}
              <span className="text-sm font-semibold">{l.name}</span>
              <span className="text-xs text-muted-foreground">· {l.country}</span>
              <ChevronDown className={cn("ml-auto size-4 transition-transform", closed[l.id] && "-rotate-90")} />
            </button>
            {!closed[l.id] && ms.map((m) => <MatchRow key={m.id} m={m} />)}
          </section>
        );
      })}
      {!list.length && <div className="p-10 text-center text-sm text-muted-foreground">{query ? `Aucun résultat pour « ${query} ».` : real ? "Aucun match dans cet onglet." : "Les vrais matchs seront affichés dès que la source sera disponible."}</div>}
    </div>
  );
}
