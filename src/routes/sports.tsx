import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronDown, Search, X } from "lucide-react";
import { leaguesIn, flag } from "@/lib/sports";
import { useMatches } from "@/lib/use-matches";
import { MatchRow } from "@/components/fg/MatchRow";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/sports")({
  head: () => ({ meta: [
    { title: "Paris sportifs — Free Gain" },
    { name: "description", content: "Football en direct et à venir : 1X2, score exact, handicaps, buts, combinés." },
    { property: "og:title", content: "Paris sportifs — Free Gain" },
    { property: "og:description", content: "Toutes les cotes football du jour." },
  ] }),
  component: Sports,
});

const tabs = [["today", "Aujourd'hui"], ["live", "Live"], ["tomorrow", "Demain"], ["best", "Meilleures cotes"]] as const;

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function Sports() {
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<(typeof tabs)[number][0]>("today");
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const { list: matches, real } = useMatches();
  const nq = norm(q.trim());
  const list = matches.filter((m) => nq ? norm(m.home.name + " " + m.away.name + " " + (m.league?.name ?? "")).includes(nq) : tab === "live" ? m.live : tab === "tomorrow" ? m.day === "tomorrow" : tab === "best" ? Math.max(...m.odds) > 4 : m.day === "today");
  return (
    <div>
      <div className="sticky top-[49px] z-20 flex overflow-x-auto border-b bg-background no-scrollbar">
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={cn("relative shrink-0 px-4 py-3 text-sm", tab === k ? "font-semibold text-foreground" : "text-muted-foreground")}>
            {l}{k === "live" && <span className="num ml-1 rounded bg-loss/15 px-1 text-[10px] text-loss">{matches.filter((m) => m.live).length}</span>}
            {tab === k && <span className="absolute inset-x-3 bottom-0 h-0.5 bg-primary" />}
          </button>
        ))}
      </div>
      <div className="px-3 pt-2.5"><div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une équipe ou un match…" enterKeyHint="search" className="h-10 w-full rounded-full border bg-card pl-9 pr-9 text-sm outline-none focus:border-primary" />{q && <button onClick={() => setQ("")} aria-label="Effacer" className="absolute right-2 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground"><X className="size-3.5" /></button>}</div></div>
      <div className="flex items-center gap-2 px-3 py-2 text-[11px] text-muted-foreground"><span className={cn("size-1.5 rounded-full", real ? "animate-pulse bg-gain" : "bg-amber")} />{real ? "Matchs, scores et cotes réels · actualisés chaque minute" : "Mode démo : serveur de matchs injoignable"}</div>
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
      {!list.length && <div className="p-10 text-center text-sm text-muted-foreground">Aucun match dans cet onglet.</div>}
    </div>
  );
}
