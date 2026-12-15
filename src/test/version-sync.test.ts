import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { APP_BUILD, APP_VERSION } from "@/lib/update";

const root = path.resolve(__dirname, "../..");

describe("version de l'application", () => {
  it("est la même dans update.ts, version.json et sw.js", () => {
    const json = JSON.parse(readFileSync(path.join(root, "public/version.json"), "utf8")) as { version: string; build: number };
    expect(json.version).toBe(APP_VERSION);
    expect(json.build).toBe(APP_BUILD);
    expect(readFileSync(path.join(root, "public/sw.js"), "utf8")).toContain(`const VERSION = "fg-${APP_VERSION}";`);
    expect(APP_VERSION.startsWith(`v${APP_BUILD}-`)).toBe(true);
  });
});
