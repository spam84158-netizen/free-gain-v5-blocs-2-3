import { describe, expect, it } from "vitest";
import { applyEngine, findOption, generateOdds, normalizeConfig, type Fixture, type MatchInput } from "@/lib/odds-engine";
import { marketsFor } from "@/lib/sports";

const cfg = (o: Record<string, unknown>) => normalizeConfig({ enabled: true, ...o });
const rnd = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const sample = (count: number): MatchInput[] => {
  const r = rnd(7);
  return Array.from({ length: count }, (_, i) => {
    const live = r() < 0.3;
    const p = 1.05 + r() * 8;
    return {
      id: `e${i}`, home: `Club ${i}`, away: `Rival ${i}`, live, minute: live ? Math.floor(r() * 95) + 1 : undefined,
      score: live ? [Math.floor(r() * 4), Math.floor(r() * 4)] as const : undefined,
      provider: r() < 0.7 ? [p, 2.5 + r() * 3, 1.05 + r() * 12] : undefined,
    };
  });
};
const all = (m: MatchInput, c: ReturnType<typeof cfg>) => Object.values(generateOdds(m, c).mk).flat().filter((o): o is number => o !== null);
const fixture = (id: string, provider?: [number, number, number]): Fixture => ({
  id, leagueId: "pl", home: { name: "Arsenal", logo: "" }, away: { name: "Chelsea", logo: "" }, time: "20:00", live: false, markets: 0, day: "today", provider,
});

describe("générateur de cotes Free Gain", () => {
  it("avec un maximum de 3,00, aucune cote générée ne dépasse 3,00", () => {
    for (const mode of ["range", "reference"] as const) for (const sensitivity of [0, 50, 100]) {
      const c = cfg({ min: 1.02, max: 3, mode, reference: 1.5, sensitivity });
      for (const m of sample(150)) for (const o of all(m, c)) { expect(o).toBeLessThanOrEqual(3); expect(o).toBeGreaterThanOrEqual(1.02); }
    }
  });
  it("avec une plage de 1,05 à 2,50, toutes les cotes restent dans cet intervalle", () => {
    for (const snap of [false, true]) {
      const c = cfg({ min: 1.05, max: 2.5, snap, protect: false });
      for (const m of sample(150)) { const list = all(m, c); expect(list.length).toBeGreaterThan(0); for (const o of list) { expect(o).toBeGreaterThanOrEqual(1.05); expect(o).toBeLessThanOrEqual(2.5); } }
    }
  });
  it("remplace les cotes du fournisseur (1,45 / 3,80 / 5,20) par des cotes Free Gain", () => {
    const [m] = applyEngine([fixture("e1", [1.45, 3.8, 5.2])], cfg({ min: 1.02, max: 3 }));
    expect(m!.oddsFrom).toBe("freegain");
    expect(m!.odds).not.toEqual([1.45, 3.8, 5.2]);
    expect(Math.max(...m!.odds!)).toBeLessThanOrEqual(3);
    expect(JSON.stringify(m)).not.toContain("5.2");
    expect("provider" in m!).toBe(false);
    // Le favori garde la cote la plus basse, l'outsider la plus haute.
    expect(m!.odds![0]).toBeLessThan(m!.odds![2]!);
    expect(marketsFor(m!).length).toBeGreaterThanOrEqual(16);
  });
  it("cote aussi les matchs sans cote du fournisseur, et les cotes varient d'un match à l'autre", () => {
    const c = cfg({ min: 1.02, max: 3 });
    const list = applyEngine([fixture("e1"), fixture("e2", [1.2, 6, 12]), fixture("e3", [3.1, 3.2, 2.3])], c);
    expect(list.every((m) => m.gen && m.odds)).toBe(true);
    expect(new Set(list.map((m) => m.odds!.join("/"))).size).toBe(3);
  });
  it("« n'utiliser que ces valeurs » : chaque cote est une valeur de référence", () => {
    const values = [1.02, 1.03, 1.05, 1.1, 1.2, 1.5, 2, 3];
    const c = cfg({ min: 1.02, max: 3, values, snap: true });
    for (const m of sample(60)) for (const o of all(m, c)) expect(values).toContain(o);
  });
  it("générateur désactivé : ancien fonctionnement ; réglages illisibles : aucune cote", () => {
    const f = [fixture("e1", [1.45, 3.8, 5.2])];
    expect(applyEngine(f, normalizeConfig({ enabled: false }))[0]!.odds).toEqual([1.45, 3.8, 5.2]);
    expect(applyEngine(f, null)[0]!.odds).toBeUndefined();
  });
  it("retrouve l'option d'une sélection pour la revérifier au moment du pari", () => {
    const f = fixture("e99", [2, 3.2, 3.6]);
    expect(findOption(f, "e99-1x2-X")).toEqual({ key: "1x2", index: 1 });
    expect(findOption(f, "e99-ou2.5-Moins de 2.5")).toEqual({ key: "ou2.5", index: 1 });
    expect(findOption(f, "e99-h1-2 (+1)")).toEqual({ key: "h1", index: 2 });
    expect(findOption(f, "e98-1x2-X")).toBeNull();
  });
  it("corrige des limites incohérentes", () => {
    const c = normalizeConfig({ min: 0.5, max: 0.2, reference: 50 });
    expect(c.min).toBe(1.01); expect(c.max).toBe(1.01); expect(c.reference).toBe(1.01);
  });
});
