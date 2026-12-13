export const DEFAULT_BASE_URL = "https://the-house.sieralabs.com";

export type SnapshotSource = "fixture" | "coingecko";
export type WalletVerdict = "qualified-exit-liquidity" | "not-qualified" | "insufficient-data";

export interface SnapshotCoverage {
  targetUniverse: number;
  candidateCount: number;
  validatedTokenCount: number;
  pagesFetched: number;
  pageLimit: number;
  complete: boolean;
  gaps: string[];
}

export interface PublicApiMeta {
  generatedAt: string | null;
  source: SnapshotSource;
  analysisWindow: string;
  coverage: SnapshotCoverage | null;
}

export interface PublicWalletRow {
  rank: number;
  snapshotRank: number;
  address: string;
  realizedPnlUsd: number | null;
  winRatePercent: null;
  tokenCount: number;
  positiveTokenCount: number;
  evidenceRows: number;
}

export interface WatchlistResponse extends PublicApiMeta {
  qualification: {
    minimumPositiveTokens: 3;
    positiveAggregatePnlRequired: true;
    statisticalOutliersExcluded: true;
  };
  totalQualified: number;
  excludedOutliers: number;
  wallets: PublicWalletRow[];
}

export interface TokenOhlcvPoint { time: string; open: number; high: number; low: number; close: number; volume: number }
export interface TokenHolderPoint { time: string; count: number }
export interface TokenTopHolder { address: string; sharePercent: number | null }

export interface TokenSnapshot {
  id: string;
  symbol: string;
  name: string;
  priceUsd: number | null;
  priceChange24hPercent: number | null;
  marketCapUsd: number | null;
  mint?: string | null;
  houseSoldPercent?: number | null;
  labelled?: boolean | null;
  ohlcv?: TokenOhlcvPoint[];
  holders?: TokenHolderPoint[];
  topHolders?: TokenTopHolder[];
}

export interface PublicTokenRow extends TokenSnapshot { evidenceRows: number }

export interface TokensResponse extends PublicApiMeta {
  query: { search: string; page: number; pageSize: number };
  total: number;
  totalPages: number;
  coverageCounts: {
    ohlcvPaths: number;
    topHolderSnapshots: number;
    houseSold: number;
    totalTokens: number;
  };
  tokens: PublicTokenRow[];
}

export interface WeeklyResponse extends PublicApiMeta {
  repeatWinnerScreen: {
    minimumPositiveTokens: 2;
    winners: Array<{
      address: string;
      positiveTokenCount: number;
      realizedPnlUsd: number | null;
      winRatePercent: null;
    }>;
  };
  profitShare: { value: number | null; label: string; detail: string };
  coverageSummary: {
    targetUniverse: number | null;
    validatedTokenCount: number | null;
    pagesFetched: number | null;
    complete: boolean | null;
    gaps: string[];
  };
  limitations: string[];
}

export interface WalletObservation {
  tokenId: string;
  tokenSymbol: string;
  userPnlUsd: number | null;
  repeatWinnerPnlUsd: number | null;
  userExitedBeforeWinner: boolean | null;
}

export interface WalletEvidence {
  address: string;
  observations: WalletObservation[];
  analysisWindow: string;
  quoteCurrency: "USD";
  pnlMethod: "realized trade PnL from snapshot";
}

export interface WalletResponse extends PublicApiMeta {
  address: string;
  verdict: WalletVerdict;
  reason: string;
  qualifiedRepeatWinner: boolean;
  wallet: {
    address: string;
    rank: number;
    realizedPnlUsd: number | null;
    winRatePercent: null;
    tokenCount: number;
    positiveTokenCount: number;
  } | null;
  evidence: WalletEvidence | null;
}

export interface TokensQuery {
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface HouseClientOptions {
  baseUrl?: string;
  fetch?: typeof fetch;
}

export class HouseApiError extends Error {
  readonly status: number;
  readonly payload: unknown;

  constructor(status: number, payload: unknown) {
    const message = typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string" ? payload.error : `The House API request failed with status ${status}.`;
    super(message);
    this.name = "HouseApiError";
    this.status = status;
    this.payload = payload;
  }
}

export class HouseClient {
  readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: HouseClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.fetchImpl = options.fetch ?? ((input, init) => fetch(input, init));
  }

  watchlist(): Promise<WatchlistResponse> {
    return this.request("/api/watchlist");
  }

  async tokens(query: TokensQuery = {}): Promise<TokensResponse> {
    const params = new URLSearchParams();
    if (query.search !== undefined) params.set("search", query.search);
    if (query.page !== undefined) {
      if (!Number.isSafeInteger(query.page) || query.page < 1) throw new TypeError("page must be a positive integer.");
      params.set("page", String(query.page));
    }
    if (query.pageSize !== undefined) {
      if (!Number.isSafeInteger(query.pageSize) || query.pageSize < 1 || query.pageSize > 100) throw new TypeError("pageSize must be an integer between 1 and 100.");
      params.set("pageSize", String(query.pageSize));
    }
    const serialized = params.toString();
    const suffix = serialized ? `?${serialized}` : "";
    return this.request(`/api/tokens${suffix}`);
  }

  weekly(): Promise<WeeklyResponse> {
    return this.request("/api/weekly");
  }

  async wallet(address: string): Promise<WalletResponse> {
    if (typeof address !== "string" || address.trim().length === 0) throw new TypeError("address must be a non-empty string.");
    return this.request(`/api/wallet/${encodeURIComponent(address)}`);
  }

  private async request<T>(path: string): Promise<T> {
    const response = await this.fetchImpl(`${this.baseUrl}${path}`, { headers: { accept: "application/json" } });
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch (error) {
      if (response.ok) throw error;
    }
    if (!response.ok) throw new HouseApiError(response.status, payload);
    return payload as T;
  }
}

export function createHouseClient(options: HouseClientOptions = {}): HouseClient {
  return new HouseClient(options);
}
