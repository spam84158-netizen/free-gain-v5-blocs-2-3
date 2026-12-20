import { createFileRoute, Link } from "@tanstack/react-router";
import { Gift, Users, Percent, ArrowDownLeft, ArrowUpRight, Trophy, Dices, TrendingUp, ArrowRight, MessagesSquare } from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { useMatches } from "@/lib/use-matches";
import { games } from "@/lib/games";
import { MatchRow } from "@/components/fg/MatchRow";
import { GameTile } from "@/components/fg/GameTile";
import { SectionHead } from "@/components/fg/SectionHead";
import { Reviews } from "@/components/fg/Reviews";
import { DailyBonus } from "@/components/fg/DailyBonus";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Free Gain — Pariez, jouez et gagnez" },
    { name: "description", content: "Matchs en direct, casino original Free Gain, bonus et parrainage en F CFA." },
    { property: "og:title", content: "Free Gain — Pariez, jouez et gagnez" },
    { property: "og:description", content: "Matchs en direct, casino original, bonus et parrainage." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Home,
});

function Home() {
  const { list: matches, real } = useMatches();
  const { balance, bonus, hidden } = useStore();
  const live = matches.filter((m) => m.live).slice(0, 4);
  const upcoming = matches.filter((m) => !m.live).slice(0, 6);
  const actions = [
    { to: "/sports" as const, t: "Matchs & paris", s: live.length ? `${live.length} en direct` : "Foot réel et coupon", icon: Trophy, c: "bg-fg-red text-white" },
    { to: "/casino" as const, t: "Casino", s: `${games.length} jeux`, icon: Dices, c: "bg-fg-yellow text-ink" },
  ];
  return (
    <div className="fg-home fg-stagger">
      <h1 className="sr-only">Free Gain — paris sportifs et casino</h1>

      <section className="mx-4 rounded-[22px] border-2 border-edge bg-ink p-4 text-cream" style={{ boxShadow: "0 4px 0 var(--fg-red)" }} aria-label="Votre portefeuille">
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0"><div className="text-xs font-bold uppercase tracking-widest opacity-70">Mon solde</div><div className="num mt-1 truncate text-[28px] font-bold leading-none">{hidden ? "••••• F" : fmtF(balance)}</div></div>
          <div className="shrink-0 rounded-full bg-fg-yellow px-3 py-1 text-right text-ink"><span className="text-[10px] font-bold uppercase">Bonus </span><span className="num text-sm font-bold">{hidden ? "•••" : fmtF(bonus)}</span></div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Link to="/wallet" search={{ tab: "dep" }} className="ink-btn !min-h-13 bg-fg-green text-base text-ink" style={{ boxShadow: "0 4px 0 oklch(0 0 0)" }}><ArrowDownLeft className="size-5" />Déposer</Link>
          <Link to="/wallet" search={{ tab: "wd" }} className="ink-btn !min-h-13 bg-cream text-base text-ink" style={{ boxShadow: "0 4px 0 oklch(0 0 0)" }}><ArrowUpRight className="size-5" />Retirer</Link>
        </div>
      </section>

      <DailyBonus />

      <section className="grid grid-cols-2 gap-3 px-4" aria-label="Accès rapides">
        {actions.map((x) => (
          <Link key={x.to} to={x.to} className={`ink-btn !h-auto !justify-start !gap-2.5 !rounded-[20px] !px-3 !py-2.5 text-left ${x.c}`} style={{ boxShadow: "0 4px 0 var(--edge-shadow)" }}>
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-white text-ink"><x.icon className="size-5" /></span>
            <span className="min-w-0 flex-1"><span className="block truncate font-display text-[15px] font-extrabold leading-tight">{x.t}</span><span className="block truncate font-sans text-xs font-medium opacity-85">{x.s}</span></span>
            <ArrowRight className="hidden size-4 shrink-0 sm:block" strokeWidth={2.6} />
          </Link>
        ))}
      </section>

      <div className="grid grid-cols-5 gap-2 px-3">
        {([
          { to: "/daily", icon: Gift, t: "Quiz", c: "bg-fg-pink" },
          { to: "/promos", icon: Percent, t: "Promos", c: "bg-fg-green" },
          { to: "/referral", icon: Users, t: "Parrainage", c: "bg-fg-amber" },
          { to: "/invest", icon: TrendingUp, t: "Investir", c: "bg-fg-blue text-white" },
          { to: "/groupe", icon: MessagesSquare, t: "Groupe", c: "bg-fg-yellow" },
        ] as const).map((x) => (
          <Link key={x.t} to={x.to} className="press flex flex-col items-center gap-1.5 text-center">
            <span className={`flex size-12 items-center justify-center rounded-full border-2 border-edge text-foreground ${x.c}`} style={{ boxShadow: "0 3px 0 var(--edge-shadow)" }}><x.icon className="size-5" strokeWidth={2.2} /></span>
            <span className="text-xs font-bold">{x.t}</span>
          </Link>
        ))}
      </div>


      <div className="fg-wide">
        <SectionHead eyebrow={real ? "Données réelles" : "En direct"} title={live.length ? "Live maintenant" : "Prochains matchs"} to="/sports" />
        <div className="fg-match-grid">
          {(live.length ? live : upcoming.slice(0, 4)).map((m) => <MatchRow key={m.id} m={m} />)}
        </div>
        {!matches.length && <div className="fg-empty">Les rencontres seront affichées dès que la source sportive répondra.</div>}
      </div>

      <div className="fg-wide">
        <SectionHead title="Jeux Originals" to="/casino" />
        <div className="flex gap-2.5 overflow-x-auto px-4 pb-3 no-scrollbar">
          {games.filter((g) => g.cat !== "Tables").slice(0, 10).map((g) => <GameTile key={g.slug} g={g} size="lg" />)}
        </div>
      </div>

      {upcoming.length > 0 && live.length > 0 && <div className="fg-wide">
        <SectionHead eyebrow="À venir" title="Matchs populaires" to="/sports" />
        <div className="fg-match-grid">{upcoming.slice(0, 6).map((m) => <MatchRow key={m.id} m={m} />)}</div>
      </div>}

      <div className="fg-wide">
        <SectionHead title="Avis des joueurs" />
        <div className="px-4"><Reviews /></div>
      </div>

      <p className="fg-wide px-4 pb-2 text-center text-xs font-semibold text-muted-foreground">18+ · Jouez de manière responsable.</p>
    </div>
  );
}
