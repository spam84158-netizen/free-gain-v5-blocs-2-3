import { describe, expect, it } from "vitest";
import { SIM_NAME_COMBINATIONS, SIM_POOL, SIM_POOL_SIZE, tilePlayers, distinctPlayers, seeded, simEvent } from "@/lib/sim-names";
describe("simulated players", () => {
  it("offers at least 50 000 name combinations", () => expect(SIM_NAME_COMBINATIONS).toBeGreaterThanOrEqual(50000));
  it("has a fixed pool of 50–100 distinct fictitious players", () => {
    expect(SIM_POOL_SIZE).toBeGreaterThanOrEqual(50); expect(SIM_POOL_SIZE).toBeLessThanOrEqual(100);
    expect(new Set(SIM_POOL).size).toBe(SIM_POOL_SIZE);
    expect(new Set(SIM_POOL.map((p) => p.split(" ")[0])).size).toBe(SIM_POOL_SIZE);
  });
  it("gives each game different players, without duplicates inside a tile", () => {
    const a = tilePlayers("mines"), b = tilePlayers("plinko"), c = tilePlayers("free-plane");
    for (const t of [a, b, c]) expect(new Set(t).size).toBe(t.length);
    expect(a.join()).not.toBe(b.join()); expect(b.join()).not.toBe(c.join());
  });
  it("is deterministic per slug (same on server and client)", () => expect(tilePlayers("dice")).toEqual(tilePlayers("dice")));
  it("returns distinct players for a round", () => expect(new Set(distinctPlayers(8)).size).toBe(8));
  it("produces coherent events", () => {
    const r = seeded(7);
    for (let i = 0; i < 300; i++) { const e = simEvent(r, "X"); if (e.kind === "win") expect(e.payout).toBeGreaterThan(e.stake); if (e.kind === "loss") expect(e.payout).toBe(0); }
  });
});
