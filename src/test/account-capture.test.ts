import { describe, expect, it } from "vitest";
import { fmtF } from "@/lib/format";
import { accountCaptureFileName, accountCapturePath, captureRows, purposeLabel, type AccountCaptureData } from "@/lib/account-capture";

const base: AccountCaptureData = {
  depositId: "6f1c2a90-aaaa-bbbb-cccc-1234567890ab",
  userId: "b7d3e1f4-1111-2222-3333-444455556666",
  name: "Kouassi Évariste",
  email: "kouassi@example.com",
  phone: "+2250707070707",
  method: "Orange Money",
  reference: "CI240612.A12345",
  amount: 10000,
  fee: 300,
  net: 9700,
  destination: "Compte de jeu",
  balance: 12450,
  bonus: 0,
  acceptedAt: null,
  generatedAt: "2026-12-20T15:00:00.000Z",
  live: false,
};

describe("capture du compte du joueur (créée par l'application)", () => {
  it("range l'image dans le dossier de l'administrateur, un fichier par dépôt", () => {
    expect(accountCapturePath("admin-1", "dep-9")).toBe("admin-1/compte-dep-9.png");
  });
  it("donne un nom de fichier sans accents ni caractères spéciaux", () => {
    expect(accountCaptureFileName(base)).toBe("compte-Kouassi-Evariste-6f1c2a90.png");
    expect(accountCaptureFileName({ name: "  ///  ", depositId: "abcdef123456" })).toBe("compte-joueur-abcdef12.png");
  });
  it("nomme la destination du dépôt", () => {
    expect(purposeLabel(null)).toBe("Compte de jeu");
    expect(purposeLabel("wallet")).toBe("Compte de jeu");
    expect(purposeLabel("battery")).toBe("Recharge batterie");
    expect(purposeLabel("invest", 90)).toBe("Investissement (90 j)");
  });
  it("affiche montants, référence et destination ; un tiret quand une valeur manque", () => {
    const rows = Object.fromEntries(captureRows(base));
    expect(rows["Montant envoyé"]).toBe(fmtF(10000));
    expect(rows["Commission"]).toBe(`− ${fmtF(300)}`);
    expect(rows["Montant crédité"]).toBe(fmtF(9700));
    expect(rows["Référence"]).toBe("CI240612.A12345");
    expect(rows["Destination"]).toBe("Compte de jeu");
    expect(rows["Dépôt accepté le"]).toBe("—");
    const vide = Object.fromEntries(captureRows({ ...base, phone: null, reference: null }));
    expect(vide["Numéro du joueur"]).toBe("—");
    expect(vide["Référence"]).toBe("—");
  });
});
