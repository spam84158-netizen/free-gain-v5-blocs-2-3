import { afterEach, describe, expect, it } from "vitest";
import { normalizeChatId } from "@/lib/telegram.server";
import { secret } from "@/lib/secrets.server";
import { ASSISTANT_SYSTEM } from "@/lib/assistant-rules";

describe("normalizeChatId", () => {
  it("garde un identifiant numérique", () => {
    expect(normalizeChatId("-1001234567890")).toBe("-1001234567890");
    expect(normalizeChatId("  -1001234567890 ")).toBe("-1001234567890");
  });
  it("convertit un lien ou un nom public en @nom", () => {
    expect(normalizeChatId("https://t.me/notifyGroupGc")).toBe("@notifyGroupGc");
    expect(normalizeChatId("t.me/notifyGroupGc/")).toBe("@notifyGroupGc");
    expect(normalizeChatId("@notifyGroupGc")).toBe("@notifyGroupGc");
    expect(normalizeChatId("notifyGroupGc")).toBe("@notifyGroupGc");
  });
  it("convertit un lien de message de supergroupe", () => {
    expect(normalizeChatId("https://t.me/c/1234567890/55")).toBe("-1001234567890");
  });
  it("refuse un lien d'invitation privé et le vide", () => {
    expect(normalizeChatId("https://t.me/+AbCdEfGhIjK")).toBeUndefined();
    expect(normalizeChatId("https://t.me/joinchat/AbCdEf")).toBeUndefined();
    expect(normalizeChatId("")).toBeUndefined();
    expect(normalizeChatId(undefined)).toBeUndefined();
  });
});

describe("secret", () => {
  const KEY = "FG_TEST_SECRET";
  afterEach(() => { delete process.env[KEY]; });
  it("retire espaces, retours à la ligne, guillemets et Bearer", () => {
    process.env[KEY] = ' "gsk_abc123"\r\n';
    expect(secret(KEY)).toBe("gsk_abc123");
    process.env[KEY] = "Bearer gsk_abc123";
    expect(secret(KEY)).toBe("gsk_abc123");
    process.env[KEY] = "'AIzaXYZ'";
    expect(secret(KEY)).toBe("AIzaXYZ");
  });
  it("renvoie undefined pour une valeur vide", () => {
    process.env[KEY] = "   ";
    expect(secret(KEY)).toBeUndefined();
    expect(secret("FG_TEST_ABSENT")).toBeUndefined();
  });
});

describe("règles de l'assistant", () => {
  it("contiennent les garde-fous essentiels", () => {
    expect(ASSISTANT_SYSTEM).toMatch(/JAMAIS un mot de passe/);
    expect(ASSISTANT_SYSTEM).toMatch(/Aucune action/);
    expect(ASSISTANT_SYSTEM).toMatch(/18 ans/);
    expect(ASSISTANT_SYSTEM).toMatch(/Parler à un agent/);
  });
});
