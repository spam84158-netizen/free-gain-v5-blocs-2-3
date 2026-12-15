import { describe, expect, it } from "vitest";
import { DEFAULT_THEME, THEMES, normalizeTheme } from "@/lib/theme";
import { isFestiveSeason } from "@/components/fg/Festive";

describe("couleur de l'application", () => {
  it("propose noir, blanc, bleu, vert, jaune et crème", () => {
    expect(THEMES.map((t) => t.id).sort()).toEqual(["blanc", "bleu", "creme", "jaune", "noir", "vert"]);
  });
  it("utilise le noir par défaut", () => {
    expect(DEFAULT_THEME).toBe("noir");
    expect(normalizeTheme(null)).toBe("noir");
    expect(normalizeTheme("rose")).toBe("noir");
  });
  it("garde la couleur choisie", () => {
    for (const id of ["blanc", "bleu", "vert", "jaune", "creme"] as const) expect(normalizeTheme(id)).toBe(id);
  });
});

describe("décor de Noël", () => {
  it("s'affiche pendant les fêtes uniquement", () => {
    expect(isFestiveSeason(new Date(2026, 11, 14))).toBe(true);
    expect(isFestiveSeason(new Date(2027, 0, 3))).toBe(true);
    expect(isFestiveSeason(new Date(2027, 0, 20))).toBe(false);
    expect(isFestiveSeason(new Date(2026, 6, 1))).toBe(false);
  });
});
