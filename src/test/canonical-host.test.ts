import { describe, expect, it } from "vitest";
import { legacyRedirectTarget } from "@/lib/canonical-host";

describe("redirection de l'ancienne adresse workers.dev", () => {
  it("renvoie vers richfreegain.com en gardant le chemin et les paramètres", () => {
    expect(legacyRedirectTarget("https://free-gain.publicpages.workers.dev/")).toBe("https://richfreegain.com/");
    expect(legacyRedirectTarget("https://free-gain.publicpages.workers.dev/casino")).toBe("https://richfreegain.com/casino");
    expect(legacyRedirectTarget("https://free-gain.publicpages.workers.dev/x?y=1")).toBe("https://richfreegain.com/x?y=1");
    expect(legacyRedirectTarget("https://autre.exemple.workers.dev/a/b?c=d&e=f")).toBe("https://richfreegain.com/a/b?c=d&e=f");
  });
  it("sert normalement le domaine officiel", () => {
    expect(legacyRedirectTarget("https://richfreegain.com/casino")).toBeNull();
    expect(legacyRedirectTarget("https://www.richfreegain.com/x?y=1")).toBeNull();
    expect(legacyRedirectTarget("http://localhost:8080/")).toBeNull();
  });
});
