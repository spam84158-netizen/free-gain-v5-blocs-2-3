import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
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

function Sports() {
  const [tab, setTab] = useState<(typeof tabs)[number][0]>("today");
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const { list: matches, real } = useMatches();
  const list = matches.filter((m) => tab === "live" ? m.live : tab === "tomorrow" ? m.day === "tomorrow" : tab === "best" ? Math.max(...m.odds) > 4 : m.day === "today");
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
      <div className="flex items-center gap-2 px-3 py-2 text-[11px] text-muted-foreground"><span className={cn("size-1.5 rounded-full", real ? "animate-pulse bg-gain" : "bg-amber")} />{real ? "Matchs, scores et cotes réels · actualisés chaque minute" : "Mode hors ligne · matchs de démonstration"}</div>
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
