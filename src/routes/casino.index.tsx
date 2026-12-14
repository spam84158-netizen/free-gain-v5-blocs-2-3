import { createFileRoute, Link } from "@tanstack/react-router";
import { useDeferredValue, useState } from "react";
import {
  ArrowUpRight,
  Search,
  LayoutGrid,
  Sparkles,
  Rocket,
  Cherry,
  Spade,
} from "lucide-react";
import { games } from "@/lib/games";
import { GameTile } from "@/components/fg/GameTile";
import { SectionHead } from "@/components/fg/SectionHead";

export const Route = createFileRoute("/casino/")({
  head: () => ({
    meta: [
      { title: "Casino Free Gain — Crash, Mines, Plinko, Roulette" },
      {
        name: "description",
        content:
          "Jeux originaux Free Gain : Free Plane, Mines, Plinko, Penalty, Tour, Roulette, machines à sous.",
      },
      { property: "og:title", content: "Casino Free Gain" },
      {
        property: "og:description",
        content: "Jeux originaux, tables et machines à sous.",
      },
    ],
  }),
  component: Casino,
});

const cats = ["Tous", "Originals", "Crash", "Slots", "Tables"] as const;
const catIcons = {
  Tous: LayoutGrid,
  Originals: Sparkles,
  Crash: Rocket,
  Slots: Cherry,
  Tables: Spade,
} as const;

function Casino() {
  const [cat, setCat] = useState<(typeof cats)[number]>("Tous");
  const [q, setQ] = useState("");
  const [max, setMax] = useState(12);
  const dq = useDeferredValue(q);
  const list = games.filter(
    (g) =>
      (cat === "Tous" || g.cat === cat) &&
      g.name.toLowerCase().includes(dq.toLowerCase()),
  );
  const feat = games[0]!;

  return (
    <div className="fg-content-page fg-stagger space-y-6 pb-10">
      <header className="flex items-end justify-between gap-4 px-4 pt-4">
        <div>
          <div className="eyebrow mb-2">La sélection Free Gain</div>
          <h1 className="font-display font-extrabold tracking-tight">
            Casino Originals
          </h1>
        </div>
        <span className="ink-chip num shrink-0 bg-fg-yellow px-3 py-2 text-xs font-bold text-ink">
          {games.length} jeux
        </span>
      </header>

      <Link
        to="/casino/$slug"
        params={{ slug: feat.slug }}
        className="fg-featured-game press !mx-4 !overflow-hidden !rounded-[28px] !border-2 !border-edge !bg-ink !text-cream"
        style={{ boxShadow: "0 6px 0 var(--fg-yellow)" }}
      >
        <img
          src={feat.img}
          alt={feat.name}
          fetchPriority="high"
          decoding="async"
          width={600}
          height={360}
          className="object-cover"
        />
        <div className="min-w-0 space-y-3 p-2">
          <span className="inline-flex rounded-full border-2 border-cream px-3 py-1 text-[10px] font-bold uppercase tracking-widest">
            À la une · Assurance incluse
          </span>
          <h2 className="font-display text-3xl font-extrabold tracking-tight">
            {feat.name}
          </h2>
          <p className="text-sm leading-relaxed opacity-75">{feat.tagline}</p>
          <span className="inline-flex min-h-11 items-center gap-2 rounded-full bg-fg-yellow px-4 text-sm font-bold text-ink">
            Découvrir le jeu <ArrowUpRight className="size-4" />
          </span>
        </div>
      </Link>

      <div className="px-4 pt-2">
        <label
          className="flex min-h-13 items-center gap-3 rounded-full border-2 border-edge bg-card px-4 text-foreground focus-within:ring-2 focus-within:ring-edge focus-within:ring-offset-2"
          style={{ boxShadow: "0 4px 0 var(--edge-shadow)" }}
        >
          <Search className="size-5 shrink-0" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setMax(12);
            }}
            aria-label="Rechercher un jeu"
            placeholder="Quel sera votre prochain jeu ?"
            className="!min-h-0 min-w-0 flex-1 !border-0 !bg-transparent !shadow-none text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
        </label>
      </div>

      <div className="sticky top-[64px] z-20 bg-background/95 py-2 backdrop-blur">
        <div className="fg-tabs" role="tablist" aria-label="Catégories de jeux">
          {cats.map((c) => {
            const Icon = catIcons[c];
            return (
              <button
                key={c}
                type="button"
                role="tab"
                aria-selected={cat === c}
                onClick={() => {
                  setCat(c);
                  setMax(12);
                }}
                className="fg-tab inline-flex min-h-11 items-center gap-2"
              >
                <Icon className="size-4" />
                {c}
              </button>
            );
          })}
        </div>
      </div>

      {cat === "Tous" && !q && (
        <section>
          <SectionHead eyebrow="À découvrir" title="Nouveautés" />
          <div className="flex gap-4 overflow-x-auto px-4 pb-3 no-scrollbar">
            {games
              .filter((g) => g.badge === "Nouveau" || g.badge === "Exclusif")
              .map((g) => (
                <GameTile key={g.slug} g={g} size="lg" />
              ))}
          </div>
        </section>
      )}

      <section>
        <SectionHead
          eyebrow={`${list.length} jeux · À vous de choisir`}
          title={cat === "Tous" ? "Tous les jeux" : cat}
        />
        <div className="fg-casino-grid">
          {list.slice(0, max).map((g) => (
            <GameTile key={g.slug} g={g} />
          ))}
        </div>

        {list.length === 0 && (
          <div className="fg-empty">
            <strong>Aucun jeu trouvé</strong>
            Essayez un autre nom ou une autre catégorie.
          </div>
        )}

        {list.length > max && (
          <div className="px-4 pt-5">
            <button
              onClick={() => setMax((m) => m + 12)}
              className="ink-btn w-full bg-cream text-ink"
            >
              Voir plus de jeux
              <span className="num rounded-full bg-ink px-2 py-0.5 text-xs text-cream">
                {list.length - max}
              </span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
