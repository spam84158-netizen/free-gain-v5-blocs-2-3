import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Gift, Users, Zap, Brain, Percent, Sparkles, ArrowDownLeft, ArrowUpRight, Trophy, Dices } from "lucide-react";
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
import { TrendingUp } from "lucide-react";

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
  useEffect(() => { const t = setInterval(() => setB((x) => (x + 1) % banners.length), 4000); return () => clearInterval(t); }, []);
  const { list: matches, real } = useMatches();
  const { balance, bonus, hidden } = useStore();
  const live = matches.filter((m) => m.live).slice(0, 4);
  const upcoming = matches.filter((m) => !m.live).slice(0, 6);
  return (
    <div className="space-y-5 pb-4">
      <section className="bg-hero relative mx-3 mt-3 overflow-hidden rounded-3xl border shadow-card rise">
        <img src={fox} alt="Le renard Free Gain" className="animate-float pointer-events-none absolute right-3 top-3 size-28 rounded-2xl object-cover shadow-card" />
        <div className="relative p-5 pr-32">
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider"><Sparkles className="size-3 text-amber" />Bonus 100 % au 1er dépôt</span>
          <h1 className="font-display mt-3 text-[28px] font-bold leading-[1.02]">Jouez malin.<br /><span className="text-grad">Gagnez plus.</span></h1>
          <p className="mt-2 text-[13px] text-muted-foreground">Paris foot en direct, 52 jeux avec cashback jusqu'à 80 %, roue et quiz chaque jour.</p>
        </div>
        <div className="relative m-2 mt-0 rounded-2xl border bg-card p-3">
          <div className="flex items-end justify-between">
            <div><div className="eyebrow">Mon solde</div><div className="num font-display text-2xl font-bold">{hidden ? "••••• F" : fmtF(balance)}</div></div>
            <div className="text-right"><div className="eyebrow">Bonus</div><div className="num text-sm font-semibold text-primary">{fmtF(bonus)}</div></div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link to="/wallet" search={{ tab: "dep" }} className="press shine bg-grad-primary flex h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-bold"><ArrowDownLeft className="size-4" />Déposer</Link>
            <Link to="/wallet" search={{ tab: "wd" }} className="press flex h-11 items-center justify-center gap-1.5 rounded-xl border bg-elevated text-sm font-semibold"><ArrowUpRight className="size-4" />Retirer</Link>
          </div>
        </div>
      </section>

      <DailyBonus />

      <div className="grid grid-cols-4 gap-2 px-3">
        {([
          { to: "/sports", icon: Trophy, t: "Sports", c: "bg-grad-primary" },
          { to: "/casino", icon: Dices, t: "Casino", c: "bg-grad-gold" },
          { to: "/daily", icon: Gift, t: "Roue", c: "bg-violet text-foreground" },
          { to: "/promos", icon: Percent, t: "Promos", c: "bg-sky text-background" },
        ] as const).map((x, i) => (
          <Link key={x.t} to={x.to} className="press rise flex flex-col items-center gap-1.5" style={{ animationDelay: `${60 + i * 45}ms` }}>
            <span className={`flex size-14 items-center justify-center rounded-2xl shadow-card ${x.c}`}><x.icon className="size-6" strokeWidth={1.8} /></span>
            <span className="text-[11px] font-medium">{x.t}</span>
          </Link>
        ))}
      </div>

      <Link to={banners[b]!.to} className="mx-3 flex items-center gap-3 rounded-2xl border bg-card p-4">
        {(() => { const I = banners[b]!.icon; return <span className="flex size-11 items-center justify-center rounded-xl bg-elevated"><I className={`size-6 ${banners[b]!.tone}`} strokeWidth={1.6} /></span>; })()}
        <div key={b} className="rise flex-1"><div className="font-semibold">{banners[b]!.title}</div><div className="text-xs text-muted-foreground">{banners[b]!.sub}</div></div>
        <div className="flex gap-1">{banners.map((_, i) => <span key={i} className={`h-1 rounded-full transition-all ${i === b ? "w-4 bg-primary" : "w-1.5 bg-border"}`} />)}</div>
      </Link>

      <div>
        <SectionHead eyebrow={real ? "Données réelles · mise à jour chaque minute" : "En direct"} title={live.length ? "Live maintenant" : "Prochains matchs"} to="/sports" />
        <div className="mx-3 overflow-hidden rounded-2xl border bg-card">
          {(live.length ? live : upcoming.slice(0, 4)).map((m) => <MatchRow key={m.id} m={m} />)}
          {!matches.length && <div className="p-5 text-center text-xs text-muted-foreground">Les rencontres réelles seront affichées dès que la source sportive répondra.</div>}
        </div>
      </div>

      <div>
        <SectionHead eyebrow="Chaque jour" title="Gagnez sans parier" />
        <div className="grid grid-cols-2 gap-2 px-3">
          {([
            { to: "/daily", icon: Gift, t: "Roue gratuite", s: "Jusqu'à 1 000 F / jour", c: "text-primary" },
            { to: "/daily", icon: Brain, t: "Quiz foot", s: "Mise dès 300 F · côtes", c: "text-amber" },
            { to: "/casino", icon: Percent, t: "Cashback 50–80 %", s: "Sur chaque jeu casino", c: "text-sky" },
            { to: "/referral", icon: Users, t: "Parrainage", s: "1 000 F par ami", c: "text-gain" },
          ] as const).map((x) => (
            <Link key={x.t} to={x.to} className="press rounded-2xl border bg-card p-3">
              <span className="flex size-9 items-center justify-center rounded-xl bg-elevated"><x.icon className={`size-5 ${x.c}`} strokeWidth={1.6} /></span>
              <div className="mt-2 text-sm font-semibold">{x.t}</div><div className="text-[11px] text-muted-foreground">{x.s}</div>
            </Link>
          ))}
        </div>
      </div>

      <div>
        <SectionHead eyebrow="Exclusif" title="Jeux Originals" to="/casino" />
        <div className="flex gap-2 overflow-x-auto px-3 no-scrollbar">
          {games.filter((g) => g.cat !== "Tables").slice(0, 10).map((g) => <GameTile key={g.slug} g={g} size="lg" />)}
        </div>
      </div>

      <div className="bg-hero mx-3 overflow-hidden rounded-2xl border shadow-card">
        <div className="flex items-center justify-between p-4">
          <div><div className="eyebrow">Tournoi hebdo</div><div className="font-display text-lg font-semibold">Crash Masters</div></div>
          <div className="text-right"><div className="eyebrow">Fin dans</div><div className="text-sm font-semibold text-primary"><Countdown /></div></div>
        </div>
        <div className="grid grid-cols-3 divide-x border-t text-center">
          {[["Cagnotte", "2 500 000 F"], ["Joueurs", "3 412"], ["Votre rang", "—"]].map(([k, v]) => (
            <div key={k} className="p-3"><div className="eyebrow">{k}</div><div className="num text-sm font-semibold">{v}</div></div>
          ))}
        </div>
      </div>

      <Link to="/invest" className="press mx-3 flex items-center gap-3 rounded-2xl border bg-card p-4">
        <span className="bg-grad-gold flex size-11 shrink-0 items-center justify-center rounded-xl"><TrendingUp className="size-5" /></span>
        <div className="min-w-0 flex-1"><div className="eyebrow">Nouveau</div><div className="font-display font-semibold">Investissement</div><div className="truncate text-xs text-muted-foreground">De 500 F à 500 000 F · rendement indicatif, non garanti</div></div>
      </Link>

      <div className="mx-3"><LiveFeed /></div>

      {upcoming.length > 0 && live.length > 0 && <div>
        <SectionHead eyebrow="À venir" title="Matchs populaires" to="/sports" />
        <div className="mx-3 overflow-hidden rounded-2xl border bg-card">{upcoming.slice(0, 5).map((m) => <MatchRow key={m.id} m={m} />)}</div>
      </div>}

      <div>
        <SectionHead eyebrow="Ce que disent les joueurs" title="Avis" />
        <div className="px-3"><Reviews /></div>
      </div>

      <p className="px-4 pb-2 text-center text-[11px] text-muted-foreground">18+ · Jouez de manière responsable.</p>
    </div>
  );
}
