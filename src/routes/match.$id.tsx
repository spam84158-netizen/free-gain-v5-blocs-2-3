import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ExternalLink, Star } from "lucide-react";
import { matchById, marketsFor, leagueOf, type Match } from "@/lib/sports";
import { useMatches } from "@/lib/use-matches";
import { getMatchDetails, getMatchInfo } from "@/lib/match-details.functions";
import { useStore } from "@/lib/store";
import { Crest } from "@/components/fg/Crest";
import { OddButton } from "@/components/fg/OddButton";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/match/$id")({
  loader: ({ params }) => {
    const m = matchById(params.id);
    return m ? { title: `${m.home.name} – ${m.away.name}` } : null;
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData
          ? `${loaderData.title} — cotes | Free Gain`
          : "Match | Free Gain",
      },
      {
        name: "description",
        content: "Marchés, statistiques, forme et confrontations du match.",
      },
    ],
  }),
  component: MatchPage,
});

const TABS = [
  ["odds", "Paris"],
  ["live", "Direct"],
  ["stats", "Stats"],
  ["h2h", "Confrontations"],
] as const;

function MatchPage() {
  const { id } = Route.useParams();
  const { list } = useMatches();
  const m = list.find((x) => x.id === id) ?? matchById(id);

  if (!m) return <ArchivedMatch id={id} loadingList={!list.length} />;

  return <MatchView m={m} />;
}

/** Sélections du joueur sur cette rencontre, avec la cote enregistrée dans chaque coupon. */
function MyPicks({ id }: { id: string }) {
  const { bets } = useStore();
  const picks = bets.flatMap((b) => b.selections.filter((s) => s.matchId === id).map((s) => ({ s, b })));
  if (!picks.length) return null;
  return (
    <section className="ink-card overflow-hidden" aria-label="Vos paris sur ce match">
      <h2 className="border-b-2 border-edge bg-cream px-4 py-3 font-display text-lg font-extrabold text-ink">Vos paris sur ce match</h2>
      <ul className="divide-y-2 divide-edge/10">
        {picks.map(({ s, b }) => (
          <li key={`${b.id}-${s.id}`} className="flex items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <div className="break-words text-xs text-muted-foreground">{s.market}</div>
              <div className="break-words text-sm font-bold">{s.label}</div>
              <div className="num mt-1 text-[11px] text-muted-foreground">Coupon {b.id}</div>
            </div>
            <span className="num shrink-0 rounded-full border-2 border-edge bg-fg-yellow px-3 py-1 text-sm font-bold text-ink">{s.odd.toFixed(2)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Rencontre qui n'est plus dans la liste (terminée ou ancienne) : fiche réelle relue chez le fournisseur sportif. */
function ArchivedMatch({ id, loadingList }: { id: string; loadingList: boolean }) {
  const fetchInfo = useServerFn(getMatchInfo);
  const ok = /^e\d{1,12}$/.test(id);
  const q = useQuery({ queryKey: ["match-info", id], enabled: ok, queryFn: () => fetchInfo({ data: { id } }), staleTime: 60_000 });
  const d = q.data;
  if (!d) {
    return (
      <div className="fg-content-page space-y-5 p-4">
        <div className="fg-empty">
          <strong>{q.isLoading || loadingList ? "Chargement du match…" : "Match introuvable"}</strong>
          {!q.isLoading && !loadingList && "Les informations de cette rencontre ne sont plus disponibles."}
          <Link to="/sports" className="mt-4 inline-flex underline">Retour aux matchs</Link>
        </div>
        <MyPicks id={id} />
      </div>
    );
  }
  const when = d.start ? new Date(d.start) : null;
  return (
    <div className="fg-content-page fg-stagger space-y-6 px-3 pb-10 pt-3 sm:px-5">
      <header className="overflow-hidden rounded-[1.5rem] border-2 border-edge bg-ink text-cream" style={{ boxShadow: "0 6px 0 var(--fg-red)" }}>
        <div className="border-b-2 border-cream/20 p-3 text-center text-xs font-bold sm:text-sm">{d.league}</div>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-8 sm:gap-6 sm:px-6">
          <MatchTeam team={d.home} />
          <div className="text-center">
            <div className="num whitespace-nowrap text-4xl font-black tracking-tighter sm:text-6xl">{d.score ? `${d.score[0]} : ${d.score[1]}` : when ? when.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "—"}</div>
            <div className="mt-3 text-[10px] font-bold uppercase tracking-wide sm:text-xs">{d.status}</div>
            {when && <div className="num mt-1 text-[11px] opacity-80">{when.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })}</div>}
          </div>
          <MatchTeam team={d.away} />
        </div>
      </header>
      <MyPicks id={id} />
      {d.state === "post" && <p className="px-1 text-xs text-muted-foreground">Les marchés de cette rencontre sont fermés.</p>}
      {d.url && (
        <a href={d.url} target="_blank" rel="noopener noreferrer" className="ink-btn flex items-center justify-center gap-2 bg-cream px-4 text-sm text-ink">
          <ExternalLink className="size-4" />Voir la rencontre sur ESPN
        </a>
      )}
    </div>
  );
}

function MatchHeader({
  m,
  fav,
  onFavorite,
}: {
  m: Match;
  fav: boolean;
  onFavorite: () => void;
}) {
  const lg = leagueOf(m.leagueId, m);

  return (
    <header
      className="overflow-hidden rounded-[1.5rem] border-2 border-edge bg-ink text-cream"
      style={{ boxShadow: "0 6px 0 var(--fg-red)" }}
    >
      <div className="flex items-center justify-between gap-3 border-b-2 border-cream/20 p-3 sm:px-5">
        <div className="flex min-w-0 items-center justify-center gap-2 text-center">
          {lg.logo && (
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-cream">
              <img src={lg.logo} alt="" className="size-5 object-contain" />
            </span>
          )}
          <span className="text-xs font-bold sm:text-sm">{lg.name}</span>
        </div>
        <button
          type="button"
          onClick={onFavorite}
          aria-label="Favori"
          aria-pressed={fav}
          className="press flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-cream/40"
        >
          <Star
            className={cn(
              "size-5",
              fav && "fill-fg-yellow text-fg-yellow",
            )}
          />
        </button>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-8 sm:gap-6 sm:px-6 sm:py-10">
        <MatchTeam team={m.home} />
        <div className="text-center">
          {m.live && m.score ? (
            <>
              <div className="num whitespace-nowrap text-4xl font-black tracking-tighter sm:text-6xl">
                {m.score[0]} : {m.score[1]}
              </div>
              <span className="num mt-3 inline-flex items-center gap-2 rounded-full bg-fg-red px-3 py-1 text-xs font-bold text-cream">
                <span className="size-2 animate-pulse rounded-full bg-cream" />
                {m.minute}'
              </span>
            </>
          ) : (
            <>
              <div className="num text-4xl font-black tracking-tighter sm:text-6xl">
                {m.time}
              </div>
              <div className="mt-3 text-[10px] font-bold uppercase tracking-wide sm:text-xs">
                {m.day === "today"
                  ? "Aujourd'hui"
                  : m.day === "tomorrow"
                    ? "Demain"
                    : "Après-demain"}
              </div>
            </>
          )}
        </div>
        <MatchTeam team={m.away} />
      </div>
    </header>
  );
}

function MatchTeam({ team }: { team: Match["home"] }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-3 text-center">
      <div className="flex size-16 items-center justify-center rounded-full border-2 border-cream/30 bg-cream sm:size-20">
        <Crest src={team.logo} alt={team.name} size={48} />
      </div>
      <span className="break-words font-display text-xs font-extrabold leading-tight sm:text-base">
        {team.name}
      </span>
    </div>
  );
}

function StatGauge({
  label,
  home,
  away,
}: {
  label: string;
  home: string;
  away: string;
}) {
  const a = parseFloat(home) || 0;
  const b = parseFloat(away) || 0;
  const total = a + b || 1;

  return (
    <div>
      <div className="mb-2 grid grid-cols-[auto_1fr_auto] items-center gap-3 text-sm">
        <span className="num font-bold">{home}</span>
        <span className="text-center text-xs font-semibold">{label}</span>
        <span className="num font-bold">{away}</span>
      </div>
      <div
        role="img"
        aria-label={`${label} : ${home} à ${away}`}
        className="flex h-4 gap-1 overflow-hidden rounded-full border-2 border-edge bg-muted"
      >
        <div
          className="bg-fg-red"
          style={{ width: `${(a / total) * 100}%` }}
        />
        <div
          className="bg-ink"
          style={{ width: `${(b / total) * 100}%` }}
        />
      </div>
    </div>
  );
}

function MatchView({ m }: { m: Match }) {
  const markets = marketsFor(m);
  const groups = ["Tous", ...Array.from(new Set(markets.map((x) => x.group)))];
  const [g, setG] = useState("Tous");
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("odds");
  const [fav, setFav] = useState(false);
  const name = `${m.home.name} – ${m.away.name}`;
  const fetchDetails = useServerFn(getMatchDetails);
  const details = useQuery({
    queryKey: ["match-details", m.id],
    enabled: tab !== "odds" && !!m.espnLeague,
    queryFn: () =>
      fetchDetails({
        data: {
          id: m.id,
          league: m.espnLeague ?? "0",
          home: m.home.name,
          away: m.away.name,
        },
      }),
    refetchInterval: m.live ? 30_000 : false,
    staleTime: 20_000,
  });
  const d = details.data;

  return (
    <div className="fg-content-page fg-stagger space-y-6 px-3 pb-10 pt-3 sm:px-5">
      <MatchHeader m={m} fav={fav} onFavorite={() => setFav(!fav)} />

      <div className="fg-tabs !px-0" role="tablist" aria-label="Fiche du match">
        {TABS.map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className="fg-tab min-h-11"
          >
            {label}
            {k === "live" && m.live && (
              <span className="ml-2 inline-block size-2 animate-pulse rounded-full bg-fg-red" />
            )}
          </button>
        ))}
      </div>

      {tab === "odds" && (
        <>
          <MyPicks id={m.id} />
          {(m.oddsFrom === "maison" || m.gen) && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="ink-chip bg-cream px-3 py-1 font-bold text-ink">
                Cotes Free Gain
              </span>
              <span className="num">
                {m.gen
                  ? `Comprises entre ${m.gen.min.toFixed(2)} et ${m.gen.max.toFixed(2)}`
                  : "Comprises entre 1,02 et 9"}
              </span>
            </div>
          )}

          <div
            className="fg-tabs sticky top-[64px] z-20 !gap-2 !bg-background !px-0 py-3"
            role="tablist"
            aria-label="Marchés"
          >
            {groups.map((x) => (
              <button
                key={x}
                type="button"
                role="tab"
                aria-selected={g === x}
                onClick={() => setG(x)}
                className="fg-tab !min-h-11 !px-3 !py-2 !text-xs"
              >
                {x}
              </button>
            ))}
          </div>

          {!markets.length && (
            <div className="fg-empty">
              <strong>Cotes indisponibles</strong>
              Les cotes ne sont pas encore disponibles pour cette rencontre.
            </div>
          )}

          <div className="fg-stagger grid items-start gap-5 lg:grid-cols-2">
            {markets
              .filter((x) => g === "Tous" || x.group === g)
              .map((mk) => (
                <section key={mk.key} className="ink-card overflow-hidden">
                  <div className="border-b-2 border-edge bg-cream px-4 py-3">
                    <div className="eyebrow mb-1 text-muted-foreground">
                      {mk.group}
                    </div>
                    <h2 className="font-display text-lg font-extrabold">
                      {mk.name}
                    </h2>
                  </div>
                  <div
                    className={cn(
                      "grid gap-2 p-3 sm:p-4",
                      mk.cols === 3 ? "grid-cols-3" : "grid-cols-2",
                    )}
                  >
                    {mk.options.map((o) => (
                      <OddButton
                        key={o.label}
                        label={o.label}
                        sel={{
                          id: `${m.id}-${mk.key}-${o.label}`,
                          matchId: m.id,
                          market: mk.name,
                          label: o.label,
                          odd: o.odd ?? 0,
                          matchName: name,
                        }}
                      />
                    ))}
                  </div>
                </section>
              ))}
          </div>
        </>
      )}

      {tab !== "odds" && details.isLoading && (
        <div className="fg-empty" role="status">
          <strong>Chargement…</strong>
        </div>
      )}
      {tab !== "odds" && !details.isLoading && !d && (
        <div className="fg-empty">
          <strong>Informations indisponibles</strong>
          Informations indisponibles pour ce match pour le moment.
        </div>
      )}

      {tab === "live" && (
        <div className="fg-stagger space-y-5">
          <section className="ink-card p-5 text-center">
            <h2 className="eyebrow mb-3">Le match en direct</h2>
            {m.live ? (
              <>
                <div className="num text-5xl font-black tracking-tight">
                  {m.score?.[0]} : {m.score?.[1]}
                </div>
                <div className="num mt-3 text-xs font-bold text-loss">
                  ● {m.minute}' · mis à jour toutes les 30 s
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Le match n'a pas encore commencé (
                <span className="num">{m.time}</span>).
              </p>
            )}
          </section>

          {d?.events.length ? (
            <section className="ink-card overflow-hidden">
              <h2 className="border-b-2 border-edge bg-cream px-4 py-3 font-display text-lg font-extrabold">
                Fil du match
              </h2>
              <div className="divide-y-2 divide-edge/10">
                {d.events.map((e, i) => (
                  <div key={i} className="flex items-start gap-3 p-4">
                    <span className="num shrink-0 rounded-full border-2 border-edge bg-cream px-2 py-1 text-xs font-bold">
                      {e.minute}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold">{e.type}</div>
                      <p className="mt-1 break-words text-xs text-muted-foreground">
                        {e.text}
                      </p>
                      {e.side && (
                        <span className="mt-2 inline-block text-xs font-semibold">
                          {e.side === "home" ? m.home.name : m.away.name}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {m.url && (
            <a
              href={m.url}
              target="_blank"
              rel="noopener noreferrer"
              className="ink-btn flex items-center justify-center gap-2 bg-cream px-4 text-sm"
            >
              <ExternalLink className="size-4" />
              Suivre le match sur ESPN
            </a>
          )}
        </div>
      )}

      {tab === "stats" && d && (
        <div className="fg-stagger space-y-5">
          <section className="ink-card p-4 sm:p-5">
            <h2 className="mb-5 font-display text-xl font-extrabold">
              La forme du moment
            </h2>
            <div className="grid gap-5 sm:grid-cols-2">
              {(
                [
                  ["home", m.home.name],
                  ["away", m.away.name],
                ] as const
              ).map(([k, n]) => (
                <div key={k}>
                  <h3 className="mb-3 text-sm font-bold">{n}</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {d.form[k].length ? (
                      d.form[k].map((r, i) => (
                        <span
                          key={i}
                          className={cn(
                            "num flex size-9 items-center justify-center rounded-full border-2 border-edge text-xs font-bold",
                            r === "W"
                              ? "bg-fg-green text-ink"
                              : r === "D"
                                ? "bg-cream text-ink"
                                : "bg-fg-red text-cream",
                          )}
                        >
                          {r === "W" ? "V" : r === "D" ? "N" : "D"}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Forme indisponible
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="ink-card p-4 sm:p-5">
            <h2 className="mb-2 font-display text-xl font-extrabold">
              Le match en chiffres
            </h2>
            <div className="mb-6 flex justify-between gap-4 text-xs font-semibold">
              <span className="flex min-w-0 items-center gap-2">
                <span className="size-3 shrink-0 rounded-full bg-fg-red" />
                {m.home.name}
              </span>
              <span className="flex min-w-0 items-center gap-2 text-right">
                {m.away.name}
                <span className="size-3 shrink-0 rounded-full bg-ink" />
              </span>
            </div>
            {d.stats.length ? (
              <div className="space-y-6">
                {d.stats.map((s) => (
                  <StatGauge
                    key={s.label}
                    label={s.label}
                    home={s.home}
                    away={s.away}
                  />
                ))}
              </div>
            ) : (
              <div className="fg-empty">
                <strong>Statistiques à venir</strong>
                Les statistiques apparaissent quand le match commence.
              </div>
            )}
          </section>
        </div>
      )}

      {tab === "h2h" &&
        d &&
        (d.h2h.length ? (
          <section className="ink-card overflow-hidden">
            <div className="border-b-2 border-edge bg-cream px-4 py-4">
              <div className="eyebrow mb-1 text-muted-foreground">
                Face à face
              </div>
              <h2 className="font-display text-xl font-extrabold">
                Dernières confrontations
              </h2>
            </div>
            <div className="divide-y-2 divide-edge/10">
              {d.h2h.map((x, i) => (
                <div key={i} className="p-4">
                  <div className="num mb-3 text-xs text-muted-foreground">
                    {x.date}
                  </div>
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-xs sm:text-sm">
                    <span className="break-words font-semibold">{x.home}</span>
                    <span className="num rounded-full border-2 border-edge bg-ink px-3 py-2 font-bold text-cream">
                      {x.score}
                    </span>
                    <span className="break-words text-right font-semibold">
                      {x.away}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <div className="fg-empty">
            <strong>Pas encore d'historique</strong>
            Aucune confrontation récente disponible.
          </div>
        ))}
    </div>
  );
}
