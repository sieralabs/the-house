import type { HouseSnapshot } from "@/lib/contracts";

/**
 * Checked-in fallback used by local development and CI.
 * The data pipeline can replace this file with a generated snapshot later.
 */
export const snapshot: HouseSnapshot = {
  schemaVersion: 1,
  generatedAt: null,
  source: "fixture",
  wallets: [],
  tokens: [],
};
