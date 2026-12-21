/** Règlement des coupons : 90 minutes + temps additionnel (les prolongations ne comptent pas). */
export type Leg = "won" | "lost" | "void" | "pending";
type Pair = [number, number];
export type Score = { all: Pair; first: Pair | null; h1Done: boolean; ftDone: boolean };
export type Ev = {
  status: { period?: number; displayClock?: string; type: { name: string; state: string } };
  competitions: { competitors: { homeAway: string; score?: string; team?: { id?: string } }[]; details?: { scoringPlay?: boolean; shootout?: boolean; ownGoal?: boolean; clock?: { displayValue?: string }; team?: { id?: string } }[] }[];
};
/** Délai avant de compter un but en direct (un but peut être annulé par la VAR). */
const VAR_MINUTES = 2;

export function readScore(e: Ev): Score | null {
  const { name, state } = e.status.type;
  if (state === "pre" || /POSTPONED|CANCEL|ABANDON|SUSPEND|DELAY|FORFEIT/.test(name)) return null;
  const c = e.competitions[0];
  const h = c?.competitors.find((t) => t.homeAway === "home"), a = c?.competitors.find((t) => t.homeAway === "away");
  if (h?.score == null || a?.score == null) return null;
  const total: Pair = [Number(h.score), Number(a.score)];
  const period = e.status.period ?? 0;
  const ftDone = period >= 3 || /FULL_TIME|FINAL|END_OF_REGULATION|SHOOTOUT/.test(name);
  const h1Done = ftDone || period >= 2 || name === "STATUS_HALFTIME";
  const clock = parseInt(e.status.displayClock ?? "0", 10) || 0;
  const goals = (c!.details ?? []).filter((d) => d.scoringPlay && !d.shootout)
    .map((d) => ({ min: parseInt(d.clock?.displayValue ?? "999", 10), side: d.team?.id === h.team?.id ? 0 : 1, own: !!d.ownGoal }));
  const count = (list: typeof goals, flip: boolean): Pair => {
    const p: Pair = [0, 0];
    for (const g of list) p[flip && g.own ? 1 - g.side : g.side]!++;
    return p;
  };
  // Le détail des buts doit redonner exactement le score affiché, sinon il n'est pas utilisé.
  const flip = [false, true].find((f) => { const p = count(goals, f); return p[0] === total[0] && p[1] === total[1]; });
  if (flip === undefined) return (ftDone && period <= 2 && !/AET|PEN/.test(name)) ? { all: total, first: null, h1Done, ftDone } : null;
  const seen = (done: boolean, max: number) => count(goals.filter((g) => g.min <= max && (done || clock - g.min >= VAR_MINUTES)), flip);
  return { all: seen(ftDone, 90), first: seen(h1Done, 45), h1Done, ftDone };
}

export function evalLeg(selId: string, matchId: string, s: Score): Leg {
  const rest = selId.slice(matchId.length + 1), cut = rest.indexOf("-");
  if (!selId.startsWith(`${matchId}-`) || cut < 1) return "pending";
  let key = rest.slice(0, cut);
  const label = rest.slice(cut + 1);
  let [h, a] = s.all, done = s.ftDone;
  if (key.startsWith("p1.")) {
    if (!s.first) return "pending";
    [h, a] = s.first; done = s.h1Done; key = key.slice(3);
  } else if (key.startsWith("p2.")) {
    if (!s.first || !s.h1Done) return "pending";
    h -= s.first[0]; a -= s.first[1]; key = key.slice(3);
  }
  const res = (d: number) => (d > 0 ? "1" : d < 0 ? "2" : "X");
  const is = (ok: boolean): Leg => (ok ? "won" : "lost");
  const m = /^(ou|th|ta)(\d+\.5)$/.exec(key);
  if (m) {
    const n = m[1] === "ou" ? h + a : m[1] === "th" ? h : a, line = Number(m[2]);
    // Ligne déjà dépassée : acquis tout de suite.
    if (n > line) return is(label.startsWith("Plus"));
    return done ? is(!label.startsWith("Plus")) : "pending";
  }
  if (key === "btts" && h > 0 && a > 0) return is(label === "Oui");
  if (!done) return "pending";
  if (key === "1x2") return is(label === res(h - a));
  if (key === "dc") return is(label.includes(res(h - a)));
  if (key === "dnb") return h === a ? "void" : is(label === res(h - a));
  if (key === "btts") return is(label === "Non");
  if (key === "oe") return is((label === "Pair") === ((h + a) % 2 === 0));
  if (key === "h1") return is(label.split(" ")[0] === res(h - a - 1));
  if (key === "h2") return is(label.split(" ")[0] === res(h - a + 1));
  return "pending";
}

export function settleCoupon(stake: number, odd: number, legs: { r: Leg; odd: number }[]) {
  if (!legs.length) return null;
  if (legs.some((l) => l.r === "lost")) return { status: "lost" as const, payout: 0 };
  if (legs.some((l) => l.r === "pending")) return null;
  if (legs.every((l) => l.r === "void")) return { status: "refunded" as const, payout: stake };
  const voided = legs.reduce((p, l) => (l.r === "void" ? p * l.odd : p), 1);
  return { status: "won" as const, payout: Math.floor((stake * odd) / voided + 1e-6) };
}
