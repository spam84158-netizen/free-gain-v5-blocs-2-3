import { createFileRoute, Link } from "@tanstack/react-router";
import { useDeferredValue, useState } from "react";
import { Search, LayoutGrid, Sparkles, Rocket, Cherry, Spade } from "lucide-react";
import { games } from "@/lib/games";
import { GameTile } from "@/components/fg/GameTile";
import { SectionHead } from "@/components/fg/SectionHead";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/casino/")({
  head: () => ({ meta: [
    { title: "Casino Free Gain — Crash, Mines, Plinko, Roulette" },
    { name: "description", content: "Jeux originaux Free Gain : Free Plane, Mines, Plinko, Penalty, Tour, Roulette, machines à sous." },
    { property: "og:title", content: "Casino Free Gain" },
    { property: "og:description", content: "Jeux originaux, tables et machines à sous." },
  ] }),
  component: Casino,
});

const cats = ["Tous", "Originals", "Crash", "Slots", "Tables"] as const;
const catIcons = { Tous: LayoutGrid, Originals: Sparkles, Crash: Rocket, Slots: Cherry, Tables: Spade } as const;
function Casino() {
  const [cat, setCat] = useState<(typeof cats)[number]>("Tous");
  const [q, setQ] = useState("");
  const [max, setMax] = useState(12);
  const dq = useDeferredValue(q);
  const list = games.filter((g) => (cat === "Tous" || g.cat === cat) && g.name.toLowerCase().includes(dq.toLowerCase()));
  const feat = games[0]!;
  return (
    <div>
      <Link to="/casino/$slug" params={{ slug: feat.slug }} className="fg-featured-game press">
        <img src={feat.img} alt={feat.name} fetchPriority="high" decoding="async" width={600} height={360} className="object-cover" />
        <div className="min-w-0">
          <div className="eyebrow">À la une · Assurance incluse</div>
          <div className="font-display text-2xl font-semibold">{feat.name}</div>
          <div className="text-xs text-muted-foreground">{feat.tagline}</div>
        </div>
      </Link>
      <div className="border-b p-3">
        <label className="flex h-11 items-center gap-2 rounded-md border bg-card px-3 text-sm text-muted-foreground">
          <Search className="size-4" /><input value={q} onChange={(e) => { setQ(e.target.value); setMax(12); }} aria-label="Rechercher un jeu" placeholder="Rechercher un jeu" className="min-w-0 flex-1 bg-transparent text-foreground outline-hidden" />
        </label>
      </div>
      <div className="sticky top-[53px] bg-background z-20 flex gap-1.5 overflow-x-auto border-b px-3 py-2 no-scrollbar">
        {cats.map((c) => { const I = catIcons[c]; return <button key={c} aria-pressed={cat === c} onClick={() => { setCat(c); setMax(12); }} className={cn("press flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium", cat === c ? "bg-grad-primary border-transparent" : "bg-card text-muted-foreground")}><I className="size-3.5" />{c}</button>; })}
      </div>
      {cat === "Tous" && !q && <>
        <SectionHead eyebrow="Free Gain" title="Nouveautés" />
        <div className="flex gap-2 overflow-x-auto p-3 no-scrollbar">{games.filter((g) => g.badge === "Nouveau" || g.badge === "Exclusif").map((g) => <GameTile key={g.slug} g={g} size="lg" />)}</div>
      </>}
      <SectionHead eyebrow={`${list.length} jeux`} title={cat === "Tous" ? "Tous les jeux" : cat} />
      <div className="fg-casino-grid">{list.slice(0, max).map((g) => <GameTile key={g.slug} g={g} />)}</div>
      {list.length === 0 && <div className="fg-empty"><strong>Aucun jeu trouvé</strong>Essayez un autre nom ou une autre catégorie.</div>}
      {list.length > max && <div className="px-3 pb-6"><button onClick={() => setMax((m) => m + 12)} className="press h-11 w-full rounded-xl border bg-card text-sm font-semibold">Voir plus de jeux ({list.length - max})</button></div>}
    </div>
  );
}
