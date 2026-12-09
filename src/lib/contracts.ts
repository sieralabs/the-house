export type SnapshotSource = "fixture" | "coingecko";

export interface TokenSnapshot {
  id: string;
  symbol: string;
  name: string;
  priceUsd: number | null;
  priceChange24hPercent: number | null;
  marketCapUsd: number | null;
}

export interface WalletSnapshot {
  address: string;
  rank: number;
  realizedPnlUsd: number | null;
  winRatePercent: number | null;
  tokenCount: number;
}

export interface HouseSnapshot {
  schemaVersion: 1;
  generatedAt: string | null;
  source: SnapshotSource;
  wallets: WalletSnapshot[];
  tokens: TokenSnapshot[];
}

export interface CoinGeckoSimplePriceResponse {
  [coinId: string]: {
    usd?: number;
    usd_24h_change?: number | null;
    usd_market_cap?: number;
  };
}
