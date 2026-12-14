import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Gift, Users, Zap, Brain, Percent, Sparkles, ArrowDownLeft, ArrowUpRight, Trophy, Dices, Pause, Play } from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { useMatches } from "@/lib/use-matches";
import { DailyBonus } from "@/components/fg/DailyBonus";
import fox from "@/assets/hero-fox.webp";
import { games } from "@/lib/games";
import { MatchRow } from "@/components/fg/MatchRow";
import { GameTile } from "@/components/fg/GameTile";
import { SectionHead } from "@/components/fg/SectionHead";
import { LiveFeed } from "@/components/fg/LiveFeed";
import { Reviews } from "@/components/fg/Reviews";
import { TrendingUp, ArrowRight } from "lucide-react";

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

const banners = [
  { title: "Bonus de bienvenue 100 %", sub: "Jusqu'à 100 000 F sur votre 1er dépôt", to: "/promos" as const, icon: Gift, tone: "text-primary" },
  { title: "Free Plane — Double mise", sub: "Deux mises, deux cash-out automatiques", to: "/casino" as const, icon: Zap, tone: "text-amber" },
  { title: "Parrainez, gagnez 1 000 F", sub: "Pour chaque ami vérifié", to: "/referral" as const, icon: Users, tone: "text-sky" },
];

function Countdown() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  if (now === null) return <span className="num">--:--:--</span>;
  const end = new Date(); end.setHours(23, 59, 59, 0);
  const d = Math.max(0, end.getTime() - now) / 1000;
  const p = (n: number) => String(Math.floor(n)).padStart(2, "0");
  return <span className="num">{p(d / 3600)}:{p((d % 3600) / 60)}:{p(d % 60)}</span>;
}

function Home() {
  const [b, setB] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => { setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);
  useEffect(() => { if (!playing) return; const t = setInterval(() => setB((x) => (x + 1) % banners.length), 6000); return () => clearInterval(t); }, [playing]);
  const { list: matches, real } = useMatches();
  const { balance, bonus, hidden } = useStore();
  const live = matches.filter((m) => m.live).slice(0, 4);
  const upcoming = matches.filter((m) => !m.live).slice(0, 6);
  const actions = [
    { to: "/sports" as const, t: "Matchs & paris", s: live.length ? `${live.length} en direct maintenant` : "Foot réel, cotes et coupon", icon: Trophy, c: "bg-fg-red text-white", ring: "var(--ink)" },
    { to: "/casino" as const, t: "Casino Originals", s: "52 jeux · cashback jusqu'à 80 %", icon: Dices, c: "bg-fg-yellow text-ink", ring: "var(--ink)" },
  ];
  return (
    <div className="fg-home fg-stagger">
      <section className="px-4">
        <div className="flex items-center gap-4 text-left lg:gap-8">
          <img src={fox} alt="Aigle Free Gain" width={150} height={150} fetchPriority="high" className="size-20 rounded-full border-[3px] border-edge object-cover lg:size-36" style={{ boxShadow: "0 4px 0 var(--edge-shadow)" }} />
          <div className="min-w-0">
            <span className="eyebrow-chip"><Sparkles className="size-3" />Free Gain</span>
            <h1 className="mt-2 font-display text-[clamp(24px,6.4vw,50px)] font-extrabold leading-[1.02] tracking-[-0.04em]">Jouez malin.<br />Gagnez plus.</h1>
            <p className="mt-2 max-w-md text-[13px] leading-snug text-muted-foreground sm:text-[15px]">Paris foot en direct, 52 jeux avec cashback jusqu'à 80 %, roue et quiz chaque jour.</p>
          </div>
        </div>
      </section>

      <section className="grid gap-3 px-4 sm:grid-cols-2 lg:grid-cols-1" aria-label="Accès rapides">
        {actions.map((x) => (
          <Link key={x.to} to={x.to} className={`ink-btn !h-auto !justify-start !rounded-[22px] !px-3 !py-2.5 text-left ${x.c}`} style={{ boxShadow: "0 4px 0 var(--edge-shadow)" }}>
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-white text-ink"><x.icon className="size-6" /></span>
            <span className="min-w-0 flex-1"><span className="block font-display text-[18px] font-extrabold leading-tight">{x.t}</span><span className="block truncate font-sans text-[13px] font-medium opacity-85">{x.s}</span></span>
            <ArrowRight className="size-5 shrink-0" strokeWidth={2.6} />
          </Link>
        ))}
      </section>

      <section className="mx-4 rounded-[22px] border-2 border-edge bg-ink p-4 text-cream" style={{ boxShadow: "0 4px 0 var(--fg-red)" }} aria-label="Votre portefeuille">
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0"><div className="text-xs font-bold uppercase tracking-widest opacity-70">Mon solde</div><div className="num mt-1 truncate text-[26px] font-bold leading-none">{hidden ? "••••• F" : fmtF(balance)}</div></div>
          <div className="shrink-0 rounded-full bg-fg-yellow px-3 py-1 text-right text-ink"><span className="text-[10px] font-bold uppercase">Bonus </span><span className="num text-sm font-bold">{fmtF(bonus)}</span></div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Link to="/wallet" search={{ tab: "dep" }} className="ink-btn bg-fg-green text-ink" style={{ boxShadow: "0 4px 0 oklch(0 0 0)" }}><ArrowDownLeft className="size-5" />Déposer</Link>
          <Link to="/wallet" search={{ tab: "wd" }} className="ink-btn bg-cream text-ink" style={{ boxShadow: "0 4px 0 oklch(0 0 0)" }}><ArrowUpRight className="size-5" />Retirer</Link>
        </div>
      </section>

      <DailyBonus />

      <div className="grid grid-cols-4 gap-2.5 px-4">
        {([
          { to: "/daily", icon: Gift, t: "Roue", c: "bg-fg-pink" },
          { to: "/promos", icon: Percent, t: "Promos", c: "bg-fg-green" },
          { to: "/referral", icon: Users, t: "Parrainage", c: "bg-fg-amber" },
          { to: "/invest", icon: TrendingUp, t: "Investir", c: "bg-fg-blue text-white" },
        ] as const).map((x) => (
          <Link key={x.t} to={x.to} className="press flex flex-col items-center gap-1.5 text-center">
            <span className={`flex size-[52px] items-center justify-center rounded-full border-2 border-edge text-foreground ${x.c}`} style={{ boxShadow: "0 3px 0 var(--edge-shadow)" }}><x.icon className="size-5" strokeWidth={2.2} /></span>
            <span className="text-xs font-bold">{x.t}</span>
          </Link>
        ))}
      </div>

      <section className="mx-4 grid grid-cols-[minmax(0,1fr)_auto] overflow-hidden rounded-[22px] border-2 border-edge bg-card" style={{ boxShadow: "0 4px 0 var(--edge-shadow)" }} aria-label="Promotions à découvrir">
        <Link key={b} to={banners[b]!.to} className="fg-sel-in flex min-w-0 items-center gap-3 p-3">
          {(() => { const I = banners[b]!.icon; return <span className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-fg-yellow text-ink"><I className="size-5" /></span>; })()}
          <div className="min-w-0 flex-1"><div className="font-display font-bold leading-tight">{banners[b]!.title}</div><div className="mt-0.5 text-xs text-muted-foreground">{banners[b]!.sub}</div></div>
        </Link>
        <button type="button" className="border-l-2 border-edge px-3" aria-label={playing ? "Mettre les promotions en pause" : "Faire défiler les promotions"} onClick={() => setPlaying((v) => !v)}>{playing ? <Pause className="size-4" /> : <Play className="size-4" />}</button>
      </section>

      <div className="fg-wide">
        <SectionHead eyebrow={real ? "Données réelles · mise à jour chaque minute" : "En direct"} title={live.length ? "Live maintenant" : "Prochains matchs"} to="/sports" />
        <div className="fg-match-grid">
          {(live.length ? live : upcoming.slice(0, 4)).map((m) => <MatchRow key={m.id} m={m} />)}
        </div>
        {!matches.length && <div className="fg-empty">Les rencontres réelles seront affichées dès que la source sportive répondra.</div>}
      </div>

      <div className="fg-wide">
        <SectionHead eyebrow="Exclusif" title="Jeux Originals" to="/casino" />
        <div className="flex gap-3 overflow-x-auto px-4 pb-3 no-scrollbar">
          {games.filter((g) => g.cat !== "Tables").slice(0, 10).map((g) => <GameTile key={g.slug} g={g} size="lg" />)}
        </div>
      </div>

      <div>
        <SectionHead eyebrow="Chaque jour" title="Gagnez sans parier" />
        <div className="grid grid-cols-2 gap-3 px-4">
          {([
            { to: "/daily", icon: Gift, t: "Roue gratuite", s: "Jusqu'à 1 000 F / jour", c: "bg-fg-yellow" },
            { to: "/daily", icon: Brain, t: "Quiz foot", s: "Mise dès 300 F · côtes", c: "bg-fg-pink" },
            { to: "/casino", icon: Percent, t: "Cashback 50–80 %", s: "Sur chaque jeu casino", c: "bg-fg-green" },
            { to: "/referral", icon: Users, t: "Parrainage", s: "1 000 F par ami", c: "bg-fg-amber" },
          ] as const).map((x) => (
            <Link key={x.t} to={x.to} className="press ink-card p-3.5">
              <span className={`flex size-10 items-center justify-center rounded-full border-2 border-edge text-foreground ${x.c}`}><x.icon className="size-5" strokeWidth={2} /></span>
              <div className="mt-2.5 font-display text-[15px] font-bold leading-tight">{x.t}</div><div className="mt-0.5 text-xs text-muted-foreground">{x.s}</div>
            </Link>
          ))}
        </div>
      </div>

      <div className="mx-4 self-start overflow-hidden rounded-[24px] border-2 border-edge bg-fg-blue text-white" style={{ boxShadow: "0 5px 0 var(--edge-shadow)" }}>
        <div className="flex items-center justify-between p-4">
          <div><div className="text-[11px] font-bold uppercase tracking-widest opacity-80">Tournoi hebdo</div><div className="font-display text-xl font-extrabold">Crash Masters</div></div>
          <div className="text-right"><div className="text-[11px] font-bold uppercase tracking-widest opacity-80">Fin dans</div><div className="text-sm font-bold"><Countdown /></div></div>
        </div>
        <div className="grid grid-cols-3 border-t-2 border-edge bg-card text-center text-foreground">
          {[["Cagnotte", "2 500 000 F"], ["Joueurs", "3 412"], ["Votre rang", "—"]].map(([k, v], i) => (
            <div key={k} className={`p-3 ${i ? "border-l-2 border-edge" : ""}`}><div className="eyebrow">{k}</div><div className="num text-sm font-bold">{v}</div></div>
          ))}
        </div>
      </div>

      <div className="mx-4"><LiveFeed /></div>

      {upcoming.length > 0 && live.length > 0 && <div className="fg-wide">
        <SectionHead eyebrow="À venir" title="Matchs populaires" to="/sports" />
        <div className="fg-match-grid">{upcoming.slice(0, 6).map((m) => <MatchRow key={m.id} m={m} />)}</div>
      </div>}

      <div className="fg-wide">
        <SectionHead eyebrow="Ce que disent les joueurs" title="Avis" />
        <div className="px-4"><Reviews /></div>
      </div>

      <p className="fg-wide px-4 pb-2 text-center text-xs font-semibold text-muted-foreground">18+ · Jouez de manière responsable.</p>
    </div>
  );
}
