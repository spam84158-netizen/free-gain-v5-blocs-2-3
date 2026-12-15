import { describe, expect, it } from "vitest";
import { resolveSupabaseEnv } from "@/lib/supabase-env.server";

describe("configuration de la base côté serveur (cotes et coupons)", () => {
  it("utilise les variables du serveur quand elles existent", () => {
    expect(resolveSupabaseEnv({ SUPABASE_URL: "https://a.supabase.co/", SUPABASE_PUBLISHABLE_KEY: "k1" }, { VITE_SUPABASE_URL: "https://b.supabase.co", VITE_SUPABASE_PUBLISHABLE_KEY: "k2" }))
      .toEqual({ url: "https://a.supabase.co", key: "k1" });
  });
  it("se rabat sur les valeurs de compilation quand le Worker n'a pas SUPABASE_URL", () => {
    expect(resolveSupabaseEnv({ SUPABASE_SERVICE_ROLE_KEY: "secret" }, { VITE_SUPABASE_URL: "https://b.supabase.co", VITE_SUPABASE_PUBLISHABLE_KEY: "k2" }))
      .toEqual({ url: "https://b.supabase.co", key: "k2" });
  });
  it("reconstruit l'adresse à partir de l'identifiant du projet", () => {
    expect(resolveSupabaseEnv({ VITE_SUPABASE_PROJECT_ID: "abc" }, { VITE_SUPABASE_PUBLISHABLE_KEY: "k2" })).toEqual({ url: "https://abc.supabase.co", key: "k2" });
  });
  it("renvoie null quand rien n'est configuré", () => {
    expect(resolveSupabaseEnv({}, {})).toBeNull();
  });
});
