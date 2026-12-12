import type { HouseSnapshot } from "@/lib/contracts";

/** Checked-in fixture for local development and CI. It is not live analytics. */
export const snapshot: HouseSnapshot = {
  schemaVersion: 2,
  generatedAt: "2026-12-09T00:00:00.000Z",
  source: "fixture",
  analysisWindow: "2026-11-10 to 2026-12-09",
  wallets: [{
    address: "11111111111111111111111111111111",
    rank: 1,
    realizedPnlUsd: 18420,
    winRatePercent: 78,
    tokenCount: 3,
  }],
  tokens: [
    { id: "fixture-alpha", symbol: "ALPHA", name: "Fixture Alpha", priceUsd: 1.24, priceChange24hPercent: 8.4, marketCapUsd: 12400000 },
    { id: "fixture-beta", symbol: "BETA", name: "Fixture Beta", priceUsd: 0.48, priceChange24hPercent: -5.1, marketCapUsd: 4800000 },
    { id: "fixture-gamma", symbol: "GAMMA", name: "Fixture Gamma", priceUsd: 2.1, priceChange24hPercent: 3.2, marketCapUsd: 8100000 },
  ],
  walletEvidence: [{
    address: "11111111111111111111111111111111",
    analysisWindow: "2026-11-10 to 2026-12-09",
    quoteCurrency: "USD",
    pnlMethod: "realized trade PnL from snapshot",
    observations: [
      { tokenId: "fixture-alpha", tokenSymbol: "ALPHA", userPnlUsd: -320, repeatWinnerPnlUsd: 6200, userExitedBeforeWinner: false },
      { tokenId: "fixture-beta", tokenSymbol: "BETA", userPnlUsd: -180, repeatWinnerPnlUsd: 4100, userExitedBeforeWinner: false },
      { tokenId: "fixture-gamma", tokenSymbol: "GAMMA", userPnlUsd: -140, repeatWinnerPnlUsd: 8120, userExitedBeforeWinner: false },
    ],
  }],
};
