import type { SnapshotSource, WalletSnapshot } from "@/lib/contracts";

export type ViewState = "ready" | "loading" | "empty" | "error";

export interface WalletVerdictSnapshot {
  address: string | null;
  status: ViewState;
  rank?: number | null;
  watchlistRank?: number | null;
  pnlRank?: number | null;
  totalQualified?: number | null;
  totalWallets?: number | null;
  excludedOutliers?: number | null;
  realizedPnlUsd: number | null;
  winRatePercent: number | null;
  tokenCount: number | null;
  verdict: string | null;
  reason: string | null;
  source: "fixture" | "snapshot";
  dataQualityNote?: string | null;
}

export const walletVerdictFixture: WalletVerdictSnapshot = {
  address: null,
  status: "empty",
  rank: null,
  realizedPnlUsd: null,
  winRatePercent: null,
  tokenCount: null,
  verdict: null,
  reason: null,
  source: "fixture",
};

export function walletVerdictFromSnapshot(
  wallet: WalletSnapshot | undefined,
  source: SnapshotSource = "coingecko",
): WalletVerdictSnapshot {
  if (!wallet) {
    return {
      ...walletVerdictFixture,
      source: source === "fixture" ? "fixture" : "snapshot",
    };
  }

  return {
    address: wallet.address,
    status: "ready",
    rank: wallet.rank,
    realizedPnlUsd: wallet.realizedPnlUsd,
    winRatePercent: source === "fixture" ? wallet.winRatePercent : null,
    tokenCount: wallet.tokenCount,
    verdict: null,
    reason: null,
    source: source === "fixture" ? "fixture" : "snapshot",
  };
}
