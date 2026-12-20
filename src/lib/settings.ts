import { useQuery } from "@tanstack/react-query";
import { db } from "./db";
import { DEFAULT_FEES, MIN_DEPOSIT, MIN_WITHDRAW, type FeesConfig } from "./rules";
import { DEFAULT_ODDS_CONFIG, normalizeConfig, type OddsConfig } from "./odds-engine";

export type Settings = {
  games: Record<string, { enabled?: boolean; bonus?: boolean; difficulty?: "easy" | "normal" | "hard"; rtp?: number }>;
  limits: { min_deposit: number; min_withdraw: number; wager_multiplier: number; extra_verification_above: number; invest_max: number; invest_withdraw_min: number };
  /** show_fiction_labels : afficher (coché) ou non (décoché, par défaut) la petite mention « fictif » sur les commentaires et le flux du jeu d'avion ; les commentaires et joueurs fictifs, eux, restent toujours. */
  comments: { enabled: boolean; show_fiction_labels: boolean };
  telegram: { enabled: boolean; name: string; url: string; description: string };
  notifications: { deposits: boolean; withdrawals: boolean; investments: boolean };
  animations: { win: boolean; loss: boolean };
  accounts: Record<NetworkId, { enabled: boolean; number: string; name: string }>;
  fees: FeesConfig;
  /** Cotes 1X2 fixées à la main par l'admin, par identifiant de match : [1, X, 2]. Elles priment sur la source. */
  match_odds: Record<string, [number, number, number]>;
  /** Cotes 1X2 appliquées aux matchs sans aucune cote (désactivé tant que non renseigné). */
  default_odds: { enabled: boolean; odds: [number, number, number] };
  /** Générateur de cotes Christmas Free Gain (football) : réglages centralisés, appliqués par le serveur à tous les matchs. */
  odds_engine: OddsConfig;
};
export type NetworkId = "wave" | "orange" | "mtn" | "moov" | "celpaid";
export const NETWORKS: { id: NetworkId; name: string }[] = [
  { id: "wave", name: "Wave" }, { id: "orange", name: "Orange Money" }, { id: "mtn", name: "MTN MoMo" }, { id: "moov", name: "Moov Money" }, { id: "celpaid", name: "Celpaid" },
];
export const DEFAULT_SETTINGS: Settings = {
  games: { penalty: { enabled: true, difficulty: "normal" } },
  limits: { min_deposit: MIN_DEPOSIT, min_withdraw: MIN_WITHDRAW, wager_multiplier: 2, extra_verification_above: 10000, invest_max: 500000, invest_withdraw_min: 5000 },
  comments: { enabled: true, show_fiction_labels: false },
  telegram: { enabled: true, name: "Christmas Free Gain 2", url: "https://t.me/FreeGain1", description: "Retrouvez nos actualités et prédictions." },
  notifications: { deposits: true, withdrawals: true, investments: true },
  animations: { win: true, loss: true },
  accounts: { wave: { enabled: true, number: "0565313998", name: "" }, orange: { enabled: false, number: "", name: "" }, mtn: { enabled: true, number: "0565313998", name: "" }, moov: { enabled: false, number: "", name: "" }, celpaid: { enabled: false, number: "", name: "" } },
  fees: DEFAULT_FEES,
  match_odds: {},
  default_odds: { enabled: false, odds: [2.4, 3.1, 2.9] },
  odds_engine: DEFAULT_ODDS_CONFIG,
};
export const settingsQuery = {
  queryKey: ["settings"],
  queryFn: async (): Promise<Settings> => {
    const { data, error } = await db.from("app_settings").select("key, value");
    if (error || !data) return DEFAULT_SETTINGS;
    const out = { ...DEFAULT_SETTINGS } as Record<string, unknown>;
    for (const r of data as { key: string; value: unknown }[]) out[r.key] = { ...(out[r.key] as object), ...(r.value as object) };
    const f = out["fees"] as FeesConfig; out["fees"] = { deposit: { ...DEFAULT_FEES.deposit, ...f.deposit }, withdraw: { ...DEFAULT_FEES.withdraw, ...f.withdraw } };
    out["odds_engine"] = normalizeConfig(out["odds_engine"]);
    return out as Settings;
  },
  staleTime: 60_000,
};
/** Admin-managed settings, with safe defaults when offline. */
export const useSettings = () => useQuery(settingsQuery).data ?? DEFAULT_SETTINGS;
