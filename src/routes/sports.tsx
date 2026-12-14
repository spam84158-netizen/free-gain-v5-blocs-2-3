import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronDown, Search, X, Ticket } from "lucide-react";
import { leaguesIn, flag } from "@/lib/sports";
import { useMatches } from "@/lib/use-matches";
import { useStore } from "@/lib/store";
import { totalOdd } from "@/lib/rules";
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

const tabs = [["today", "Aujourd'hui"], ["live", "Live"], ["tomorrow", "Demain"], ["after", "Après-demain"], ["best", "Grosses cotes"]] as const;

function Sports() {
  const [tab, setTab] = useState<(typeof tabs)[number][0]>("today");
  const [query, setQuery] = useState("");
  const [comp, setComp] = useState<string>("all");
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const { list: matches, real } = useMatches();
  const { slip } = useStore();
  const byTab = matches.filter((m) => {
    const ok = tab === "live" ? m.live : tab === "tomorrow" ? m.day === "tomorrow" : tab === "after" ? m.day === "after" : tab === "best" ? !!m.odds && Math.max(...m.odds) > 4 : m.day === "today";
    const haystack = `${m.home.name} ${m.away.name} ${m.league?.name ?? m.leagueId}`.toLocaleLowerCase();
    return ok && haystack.includes(query.trim().toLocaleLowerCase());
  });
  const comps = leaguesIn(byTab);
  const list = comp === "all" ? byTab : byTab.filter((m) => m.leagueId === comp);
  const liveCount = matches.filter((m) => m.live).length;
  return (
    <div className="pb-6">
      <section className="px-4 pb-4 pt-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-display text-[34px] font-extrabold leading-none tracking-tight">Matchs</h1>
          <span className="eyebrow-chip"><span className={cn("size-2 rounded-full", real ? "bg-fg-green" : "bg-fg-amber")} />{real ? "Données réelles" : "Source indisponible"}</span>
        </div>
        <label className="mt-4 flex h-13 items-center gap-2 rounded-full border-2 border-edge bg-card px-4" style={{ boxShadow: "0 3px 0 var(--edge-shadow)" }}>
          <Search className="size-5 shrink-0" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Équipe, rencontre ou compétition" aria-label="Rechercher un match" className="!min-h-0 min-w-0 flex-1 !border-0 !bg-transparent !shadow-none text-sm outline-none placeholder:text-muted-foreground" />
          {query && <button type="button" aria-label="Effacer la recherche" onClick={() => setQuery("")} className="flex size-8 items-center justify-center rounded-full bg-muted"><X className="size-4" /></button>}
        </label>
      </section>

      <div className="sticky top-[64px] z-20 bg-background/95 pt-1 backdrop-blur">
        <div className="fg-tabs" role="tablist" aria-label="Période">
          {tabs.map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setComp("all"); }} className="fg-tab">
              {l}{k === "live" && <span className={cn("num ml-1.5 rounded-full px-1.5 text-[11px]", tab === k ? "bg-fg-red text-white" : "bg-fg-red/15 text-loss")}>{liveCount}</span>}
            </button>
          ))}
        </div>
        {comps.length > 1 && (
          <div className="flex gap-2 overflow-x-auto px-4 pb-3 no-scrollbar" aria-label="Compétitions">
            <button onClick={() => setComp("all")} className={cn("press h-9 shrink-0 rounded-full border-2 px-3 text-xs font-bold", comp === "all" ? "border-edge bg-fg-yellow" : "border-line bg-card")}>Toutes</button>
            {comps.map((l) => (
              <button key={l.id} onClick={() => setComp(l.id)} className={cn("press flex h-9 shrink-0 items-center gap-1.5 rounded-full border-2 px-3 text-xs font-bold", comp === l.id ? "border-edge bg-fg-yellow" : "border-line bg-card")}>
                {l.logo && <img src={l.logo} alt="" loading="lazy" className="size-4 object-contain" />}{l.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-6 pt-2">
        {leaguesIn(list).map((l) => {
          const ms = list.filter((m) => m.leagueId === l.id);
          if (!ms.length) return null;
          return (
            <section key={l.id} className="fg-stagger">
              <button onClick={() => setClosed({ ...closed, [l.id]: !closed[l.id] })} aria-expanded={!closed[l.id]} className="flex w-full items-center gap-2.5 px-4 pb-3 text-left">
                <span className="flex size-9 items-center justify-center rounded-full border-2 border-edge bg-card">{l.logo ? <img src={l.logo} alt="" loading="lazy" className="size-5 object-contain" /> : null}</span>
                <span className="min-w-0 flex-1"><span className="block truncate font-display text-lg font-extrabold leading-tight">{l.name}</span><span className="flex items-center gap-1.5 text-xs text-muted-foreground">{l.cc !== "eu" && <img src={flag(l.cc)} alt="" className="h-2.5 w-3.5 rounded-[2px] object-cover" />}{l.country} · {ms.length} match{ms.length > 1 ? "s" : ""}</span></span>
                <ChevronDown className={cn("size-5 transition-transform duration-300", closed[l.id] && "-rotate-90")} />
              </button>
              {!closed[l.id] && <div className="fg-match-grid fg-stagger">{ms.map((m) => <MatchRow key={m.id} m={m} />)}</div>}
            </section>
          );
        })}
      </div>
      {!list.length && <div className="fg-empty"><strong>{query ? "Aucun résultat" : "Rien ici pour l'instant"}</strong>{query ? `Aucun match pour « ${query} ».` : real ? "Aucun match dans cet onglet." : "Les vrais matchs s'afficheront dès que la source répondra — aucune rencontre fictive n'est affichée."}</div>}

      {slip.length > 0 && (
        <button type="button" onClick={() => window.dispatchEvent(new Event("fg:open-slip"))}
          className="fg-sel-in fixed inset-x-4 bottom-[calc(96px+env(safe-area-inset-bottom))] z-30 mx-auto flex h-12 max-w-[440px] items-center gap-3 rounded-full border-2 border-edge bg-fg-yellow px-4 text-ink lg:hidden" style={{ boxShadow: "0 4px 0 var(--edge-shadow)" }}>
          <Ticket className="size-5" /><span className="font-display font-bold">Voir le coupon</span>
          <span className="ml-auto num text-sm font-bold">{slip.length} · cote {totalOdd(slip.map((s) => s.odd)).toFixed(2)}</span>
        </button>
      )}
    </div>
  );
}
