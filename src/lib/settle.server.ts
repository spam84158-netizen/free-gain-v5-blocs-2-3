// Règlement automatique des coupons : scores finaux ESPN, écriture avec la clé de service.
// Sans risque de double paiement : seul un coupon encore « open » peut être modifié.
import { supabaseAdminClient } from "./supabase-admin.server";
import { evalLeg, readScore, settleCoupon, type Ev as Base, type Leg, type Score } from "./settle-rules";

type Sel = { id: string; matchId: string; odd: number; ev?: { start?: string } };
type Bet = { id: string; stake: number; odd: number; selections: Sel[]; created_at: string };
type Ev = Base & { id: string };

const DAY = 86_400_000;
const ymd = (t: number) => new Date(t).toISOString().slice(0, 10).replace(/-/g, "");

async function settleOpenBets() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabaseAdminClient() as any;
  const { data, error } = await db.from("bets").select("id,stake,odd,selections,created_at").eq("status", "open").order("created_at").limit(500);
  if (error) throw new Error(error.message);
  const bets = (data ?? []) as Bet[];
  const now = Date.now();
  const dates = new Set<string>();
  for (const b of bets) for (const s of b.selections) {
    const start = Date.parse(s.ev?.start ?? "");
    if (start > now) continue;
    const base = start || Date.parse(b.created_at);
    for (let d = -1; d <= (start ? 0 : 3); d++) if (base + d * DAY <= now) dates.add(ymd(base + d * DAY));
  }
  const scores = new Map<string, Score>();
  // Limite de requêtes d'un Worker : 25 jours par passage.
  await Promise.all([...dates].sort().slice(0, 25).map(async (d) => {
    try {
      const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard?dates=${d}&limit=1000`, { headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" } });
      if (!r.ok) return;
      for (const e of ((await r.json()) as { events?: Ev[] }).events ?? []) {
        const sc = readScore(e);
        if (sc) scores.set(`e${e.id}`, sc);
      }
    } catch { /* source indisponible : prochain passage */ }
  }));
  let settled = 0;
  for (const b of bets) {
    if (settled >= 20) break;
    const legs = b.selections.map((s) => {
      const sc = scores.get(s.matchId);
      const r: Leg = sc ? evalLeg(s.id, s.matchId, sc) : "pending";
      return { r, odd: Number(s.odd) };
    });
    const out = settleCoupon(b.stake, Number(b.odd), legs);
    if (!out) continue;
    const up = await db.from("bets").update({ ...out, credited: false, settled_at: new Date().toISOString() }).eq("id", b.id).eq("status", "open");
    if (!up.error) settled++;
  }
  return { open: bets.length, settled };
}

let last = 0;
export async function handleSettle(): Promise<Response> {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  if (Date.now() - last < 45_000) return json({ ok: true, skipped: true });
  last = Date.now();
  try { return json({ ok: true, ...(await settleOpenBets()) }); }
  catch (e) { console.error(e); return json({ ok: false }, 500); }
}
