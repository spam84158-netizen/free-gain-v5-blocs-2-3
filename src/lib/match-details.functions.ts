import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Détails d'une rencontre (stats, forme, confrontations, faits de jeu) depuis le résumé public ESPN.
// Tout est facultatif : si la source ne donne rien, la page affiche « indisponible » (jamais de fausses stats).
const SLUG: Record<string, string> = { "700": "eng.1", "740": "esp.1", "710": "fra.1", "730": "ita.1", "720": "ger.1", "775": "uefa.champions" };

export type MatchDetails = {
  stats: { label: string; home: string; away: string }[];
  form: { home: string[]; away: string[] };
  h2h: { date: string; home: string; away: string; score: string }[];
  events: { minute: string; type: string; text: string; side: "home" | "away" | "" }[];
};

/* eslint-disable @typescript-eslint/no-explicit-any */
const NAMES: Record<string, string> = {
  possessionPct: "Possession (%)", totalShots: "Tirs", shotsOnTarget: "Tirs cadrés", wonCorners: "Corners", foulsCommitted: "Fautes",
  yellowCards: "Cartons jaunes", redCards: "Cartons rouges", offsides: "Hors-jeu", saves: "Arrêts", accuratePasses: "Passes réussies",
};

export const getMatchDetails = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().regex(/^e\d{1,12}$/), league: z.string().regex(/^\d{1,6}$/), home: z.string().max(80), away: z.string().max(80) }).parse(d))
  .handler(async ({ data }): Promise<MatchDetails | null> => {
    const ev = data.id.slice(1);
    const slugs = [SLUG[data.league], "all"].filter((x): x is string => !!x);
    let j: any = null;
    for (const slug of slugs) {
      try {
        const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/summary?event=${ev}`, { headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0" } });
        if (!r.ok) continue;
        const x: any = await r.json();
        if (x && (x.boxscore || x.keyEvents || x.headToHeadGames)) { j = x; break; }
      } catch { /* essai suivant */ }
    }
    if (!j) return null;
    const side = (t: any): "home" | "away" | "" => {
      const n = String(t?.displayName ?? t?.shortDisplayName ?? "");
      if (!n) return "";
      if (n === data.home || data.home.includes(n) || n.includes(data.home)) return "home";
      if (n === data.away || data.away.includes(n) || n.includes(data.away)) return "away";
      return "";
    };
    const teams: any[] = j.boxscore?.teams ?? [];
    const pickTeam = (s: "home" | "away") => teams.find((t) => t.homeAway === s) ?? teams.find((t) => side(t.team) === s);
    const th = pickTeam("home"), ta = pickTeam("away");
    const stats: MatchDetails["stats"] = [];
    for (const key of Object.keys(NAMES)) {
      const a = th?.statistics?.find((x: any) => x.name === key)?.displayValue;
      const b = ta?.statistics?.find((x: any) => x.name === key)?.displayValue;
      if (a !== undefined && b !== undefined) stats.push({ label: NAMES[key]!, home: String(a), away: String(b) });
    }
    const formOf = (s: "home" | "away") => {
      const f: any = (j.boxscore?.form ?? []).find((x: any) => side(x.team) === s);
      return (f?.events ?? []).slice(0, 5).map((e: any) => String(e.gameResult ?? "").toUpperCase()).filter((x: string) => /^[WDL]$/.test(x));
    };
    const h2h: MatchDetails["h2h"] = [];
    for (const g of j.headToHeadGames ?? []) for (const e of g.events ?? []) {
      if (h2h.length >= 6) break;
      const hs = e.homeTeamScore ?? e.score?.split?.("-")?.[0]; const as = e.awayTeamScore ?? e.score?.split?.("-")?.[1];
      h2h.push({ date: String(e.gameDate ?? "").slice(0, 10), home: String(e.homeTeamName ?? e.homeTeam?.displayName ?? data.home), away: String(e.awayTeamName ?? e.awayTeam?.displayName ?? data.away), score: hs !== undefined && as !== undefined ? `${hs} - ${as}` : String(e.score ?? "") });
    }
    const events: MatchDetails["events"] = (j.keyEvents ?? []).filter((e: any) => e?.type?.text && !/kickoff|halftime|end/i.test(e.type.text)).slice(-20).map((e: any) => ({
      minute: String(e.clock?.displayValue ?? ""), type: String(e.type.text), text: String(e.shortText ?? e.text ?? ""), side: side(e.team),
    }));
    return { stats, form: { home: formOf("home"), away: formOf("away") }, h2h, events };
  });
