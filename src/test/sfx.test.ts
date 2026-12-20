import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { SOUNDS, clampVolume, getVolume, setVolume, soundOn, soundUrl } from "@/lib/sfx";

const root = path.resolve(__dirname, "../..");

// `bun test` n'a pas de navigateur simulé : on fournit le strict nécessaire (stockage de l'appareil).
beforeAll(() => {
  const g = globalThis as unknown as { window?: unknown; localStorage?: Storage };
  if (typeof g.localStorage === "undefined") {
    const data = new Map<string, string>();
    g.localStorage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, String(v)); }, removeItem: (k: string) => { data.delete(k); }, clear: () => data.clear(), key: () => null, length: 0 } as Storage;
  }
  if (typeof g.window === "undefined") g.window = globalThis;
});

describe("sons des jeux", () => {
  it("n'utilise que les 13 fichiers MP3 de public/sounds", () => {
    expect([...SOUNDS].sort()).toEqual(["bonus", "cash", "cashout", "click", "correct", "crash", "end", "lose", "notify", "play", "tick", "win", "wrong"]);
    for (const k of SOUNDS) {
      expect(soundUrl(k)).toBe(`/sounds/${k}.mp3`);
      const file = path.join(root, "public", "sounds", `${k}.mp3`);
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size).toBeGreaterThan(500);
    }
  });
  it("ne contient plus aucun son de synthèse", () => {
    const code = readFileSync(path.join(root, "src/lib/sfx.ts"), "utf8");
    expect(code).not.toMatch(/createOscillator|OscillatorType|synth\(|tone\(|noise\(/);
  });
  it("garde le volume entre 0 et 100 %, et 0 coupe le son", () => {
    expect(clampVolume(150)).toBe(100);
    expect(clampVolume(-5)).toBe(0);
    setVolume(35);
    expect(getVolume()).toBe(35);
    expect(soundOn()).toBe(true);
    setVolume(0);
    expect(getVolume()).toBe(0);
    expect(soundOn()).toBe(false);
  });
});
