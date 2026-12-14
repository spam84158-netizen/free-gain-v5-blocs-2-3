import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import type { Match } from "./sports";
import { applyEngine } from "./odds-engine";
import { fetchFixtures } from "./fixtures.server";
import { loadOddsConfig } from "./odds.server";

// Rencontres réelles (fixtures.server.ts) + cotes décidées par le générateur Free Gain (odds-engine.ts).
// Les deux étapes sont séparées : les prix du fournisseur ne sont jamais renvoyés quand le générateur est actif.
export const getLiveMatches = createServerFn({ method: "GET" }).handler(async (): Promise<Match[]> => {
  const [fixtures, cfg] = await Promise.all([fetchFixtures(), loadOddsConfig(getRequestHeader("authorization"))]);
  return applyEngine(fixtures, cfg);
});
