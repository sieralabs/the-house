export type SnapshotSource = "fixture" | "coingecko";
export type WalletVerdict = "qualified-exit-liquidity" | "not-qualified" | "insufficient-data";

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
  ohlcv?: Array<{ time: string; open: number; high: number; low: number; close: number; volume: number }>;
  holders?: Array<{ time: string; count: number }>;
  topHolders?: Array<{ address: string; sharePercent: number | null }>;
}

export interface WalletSnapshot {
  address: string;
  rank: number;
  realizedPnlUsd: number | null;
  winRatePercent: number | null;
  tokenCount: number;
  positiveTokenCount?: number;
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

export interface SnapshotCoverage {
  targetUniverse: number;
  candidateCount: number;
  validatedTokenCount: number;
  pagesFetched: number;
  pageLimit: number;
  complete: boolean;
  gaps: string[];
}

export interface WalletEvidenceEnrichment {
  pnlUsd: number | null;
  tradesAvailable: boolean;
}

export interface HouseSnapshot {
  schemaVersion: 1 | 2;
  generatedAt: string | null;
  source: SnapshotSource;
  analysisWindow: string;
  wallets: WalletSnapshot[];
  tokens: TokenSnapshot[];
  walletEvidence: WalletEvidence[];
  coverage?: SnapshotCoverage;
  walletEnrichment?: Record<string, WalletEvidenceEnrichment>;
}

export interface WalletCheckResponse {
  ok: true;
  verdict: WalletVerdict;
  evidence: WalletEvidence | null;
  snapshot: Pick<HouseSnapshot, "generatedAt" | "source" | "analysisWindow">;
  reason: string;
  summary?: {
    watchlistRank: number | null;
    snapshotRank: number | null;
    totalWallets: number;
    realizedPnlUsd: number | null;
    tokenCount: number;
  } | null;
}

export interface CoinGeckoSimplePriceResponse {
  [coinId: string]: {
    usd?: number | null;
    usd_24h_change?: number | null;
    usd_market_cap?: number | null;
  };
}

export interface WalletTokenRecord {
  walletAddress: string;
  tokenId: string;
  realizedPnlUsd: number;
  won: boolean;
  observedAt: string;
  traderName?: string | null;
  traderLabel?: string | null;
  traderType?: string | null;
  totalBuyCount?: number | null;
  totalSellCount?: number | null;
  totalBuyUsd?: number | null;
  totalSellUsd?: number | null;
}

export interface RankedWallet {
  walletAddress: string;
  score: number;
  overlapCount: number;
  profitShare: number;
}

export class ContractError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ContractError";
  }
}

function objectRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new ContractError(`${label} must be an object`);
  }
  return value as Record<string, unknown>;
}

function stringField(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new ContractError(`${label} must be a non-empty string`);
  }
  return value;
}

function nullableNumber(value: unknown, label: string): number | null {
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new ContractError(`${label} must be a finite number or null`);
  }
  return value;
}

export function validCalendarTimestampString(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.exec(value);
  if (!match || !Number.isFinite(new Date(value).getTime())) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth[month - 1]) return false;
  if (match[4] === undefined) return true;
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] ?? "0");
  const fractionNonZero = /[1-9]/.test(match[7] ?? "");
  return minute <= 59 && second <= 59 && (hour < 24 || hour === 24 && minute === 0 && second === 0 && !fractionNonZero);
}

function validTimestampString(value: unknown): value is string {
  return validCalendarTimestampString(value);
}

export function parseHouseSnapshot(value: unknown): HouseSnapshot {
  const root = objectRecord(value, "snapshot");
  if (root.schemaVersion !== 1 && root.schemaVersion !== 2) throw new ContractError("snapshot.schemaVersion must be 1 or 2");
  if (root.source !== "fixture" && root.source !== "coingecko") throw new ContractError("snapshot.source is invalid");
  if (!(["string", "object"].includes(typeof root.analysisWindow)) || typeof root.analysisWindow !== "string" || root.analysisWindow.length === 0) {
    throw new ContractError("snapshot.analysisWindow is invalid");
  }
  if (!("generatedAt" in root) || (root.generatedAt !== null && typeof root.generatedAt !== "string")) throw new ContractError("snapshot.generatedAt is invalid");
  if (!Array.isArray(root.wallets) || !Array.isArray(root.tokens) || !Array.isArray(root.walletEvidence)) {
    throw new ContractError("snapshot.wallets, snapshot.tokens, and snapshot.walletEvidence must be arrays");
  }

  const wallets = root.wallets.map((item, index) => {
    const row = objectRecord(item, `snapshot.wallets[${index}]`);
    if (typeof row.rank !== "number" || !Number.isInteger(row.rank) || row.rank < 1) throw new ContractError(`snapshot.wallets[${index}].rank is invalid`);
    if (typeof row.tokenCount !== "number" || !Number.isInteger(row.tokenCount) || row.tokenCount < 0) throw new ContractError(`snapshot.wallets[${index}].tokenCount is invalid`);
    if (row.positiveTokenCount !== undefined && (typeof row.positiveTokenCount !== "number" || !Number.isInteger(row.positiveTokenCount) || row.positiveTokenCount < 0)) throw new ContractError(`snapshot.wallets[${index}].positiveTokenCount is invalid`);
    return {
      address: stringField(row.address, `snapshot.wallets[${index}].address`),
      rank: row.rank,
      realizedPnlUsd: nullableNumber(row.realizedPnlUsd, `snapshot.wallets[${index}].realizedPnlUsd`),
      winRatePercent: nullableNumber(row.winRatePercent, `snapshot.wallets[${index}].winRatePercent`),
      tokenCount: row.tokenCount,
      ...(row.positiveTokenCount !== undefined ? { positiveTokenCount: row.positiveTokenCount as number } : {}),
    };
  });

  const strictTokenEnrichment = root.schemaVersion === 2;
  const tokens = root.tokens.map((item, index) => {
    const row = objectRecord(item, `snapshot.tokens[${index}]`);
    const ohlcv = row.ohlcv === undefined || row.ohlcv === null ? [] : Array.isArray(row.ohlcv) ? row.ohlcv.map((point, pointIndex) => {
      const entry = objectRecord(point, `snapshot.tokens[${index}].ohlcv[${pointIndex}]`);
      const invalidOhlcv = strictTokenEnrichment ? !validTimestampString(entry.time) || ["open", "high", "low", "close", "volume"].some((key) => typeof entry[key] !== "number" || !Number.isFinite(entry[key] as number) || (entry[key] as number) < 0) : typeof entry.time !== "string" || ["open", "high", "low", "close", "volume"].some((key) => typeof entry[key] !== "number" || !Number.isFinite(entry[key] as number));
      if (invalidOhlcv) throw new ContractError(`snapshot.tokens[${index}].ohlcv is invalid`);
      return { time: entry.time as string, open: entry.open as number, high: entry.high as number, low: entry.low as number, close: entry.close as number, volume: entry.volume as number };
    }) : (() => { throw new ContractError(`snapshot.tokens[${index}].ohlcv must be an array`); })();
    const holders = row.holders === undefined || row.holders === null ? [] : Array.isArray(row.holders) ? row.holders.map((point, pointIndex) => { const entry = objectRecord(point, `snapshot.tokens[${index}].holders[${pointIndex}]`); if ((strictTokenEnrichment ? !validTimestampString(entry.time) || typeof entry.count !== "number" || !Number.isInteger(entry.count) || entry.count < 0 : typeof entry.time !== "string" || typeof entry.count !== "number" || !Number.isFinite(entry.count))) throw new ContractError(`snapshot.tokens[${index}].holders is invalid`); return { time: entry.time as string, count: entry.count as number }; }) : (() => { throw new ContractError(`snapshot.tokens[${index}].holders must be an array`); })();
    const topHolders = row.topHolders === undefined || row.topHolders === null ? [] : Array.isArray(row.topHolders) ? row.topHolders.map((holder, holderIndex) => { const entry = objectRecord(holder, `snapshot.tokens[${index}].topHolders[${holderIndex}]`); if (typeof entry.address !== "string" || !entry.address || (entry.sharePercent !== null && (typeof entry.sharePercent !== "number" || !Number.isFinite(entry.sharePercent) || (strictTokenEnrichment && (entry.sharePercent < 0 || entry.sharePercent > 100))))) throw new ContractError(`snapshot.tokens[${index}].topHolders is invalid`); return { address: entry.address, sharePercent: entry.sharePercent as number | null }; }) : (() => { throw new ContractError(`snapshot.tokens[${index}].topHolders must be an array`); })();
    if (row.mint !== undefined && row.mint !== null && typeof row.mint !== "string") throw new ContractError(`snapshot.tokens[${index}].mint is invalid`);
    if (row.houseSoldPercent !== undefined && row.houseSoldPercent !== null && (typeof row.houseSoldPercent !== "number" || !Number.isFinite(row.houseSoldPercent))) throw new ContractError(`snapshot.tokens[${index}].houseSoldPercent is invalid`);
    if (row.labelled !== undefined && row.labelled !== null && typeof row.labelled !== "boolean") throw new ContractError(`snapshot.tokens[${index}].labelled is invalid`);
    return {
      id: stringField(row.id, `snapshot.tokens[${index}].id`),
      symbol: stringField(row.symbol, `snapshot.tokens[${index}].symbol`),
      name: stringField(row.name, `snapshot.tokens[${index}].name`),
      priceUsd: nullableNumber(row.priceUsd, `snapshot.tokens[${index}].priceUsd`),
      priceChange24hPercent: nullableNumber(row.priceChange24hPercent, `snapshot.tokens[${index}].priceChange24hPercent`),
      marketCapUsd: nullableNumber(row.marketCapUsd, `snapshot.tokens[${index}].marketCapUsd`),
      mint: row.mint as string | null | undefined,
      houseSoldPercent: row.houseSoldPercent as number | null | undefined,
      labelled: row.labelled as boolean | null | undefined,
      ohlcv,
      holders,
      topHolders,
    };
  });

  const walletEvidence = root.walletEvidence.map((item, index) => {
    const row = objectRecord(item, `snapshot.walletEvidence[${index}]`);
    if (row.quoteCurrency !== "USD" || row.pnlMethod !== "realized trade PnL from snapshot") throw new ContractError(`snapshot.walletEvidence[${index}] metadata is invalid`);
    if (!Array.isArray(row.observations)) throw new ContractError(`snapshot.walletEvidence[${index}].observations must be an array`);
    const observations = row.observations.map((observation, observationIndex) => {
      const entry = objectRecord(observation, `snapshot.walletEvidence[${index}].observations[${observationIndex}]`);
      if (typeof entry.userExitedBeforeWinner !== "boolean" && entry.userExitedBeforeWinner !== null) throw new ContractError("wallet observation exit flag is invalid");
      return {
        tokenId: stringField(entry.tokenId, "wallet observation tokenId"),
        tokenSymbol: stringField(entry.tokenSymbol, "wallet observation tokenSymbol"),
        userPnlUsd: nullableNumber(entry.userPnlUsd, "wallet observation userPnlUsd"),
        repeatWinnerPnlUsd: nullableNumber(entry.repeatWinnerPnlUsd, "wallet observation repeatWinnerPnlUsd"),
        userExitedBeforeWinner: entry.userExitedBeforeWinner,
      };
    });
    return {
      address: stringField(row.address, `snapshot.walletEvidence[${index}].address`),
      observations,
      analysisWindow: stringField(row.analysisWindow, `snapshot.walletEvidence[${index}].analysisWindow`),
      quoteCurrency: "USD" as const,
      pnlMethod: "realized trade PnL from snapshot" as const,
    };
  });

  let coverage: SnapshotCoverage | undefined;
  if (root.coverage !== undefined) {
    const row = objectRecord(root.coverage, "snapshot.coverage");
    const numericKeys = ["targetUniverse", "candidateCount", "validatedTokenCount", "pagesFetched", "pageLimit"] as const;
    if (numericKeys.some((key) => typeof row[key] !== "number" || !Number.isInteger(row[key]) || (row[key] as number) < 0) || typeof row.complete !== "boolean" || !Array.isArray(row.gaps) || row.gaps.some((gap) => typeof gap !== "string")) {
      throw new ContractError("snapshot.coverage is invalid");
    }
    coverage = { targetUniverse: row.targetUniverse as number, candidateCount: row.candidateCount as number, validatedTokenCount: row.validatedTokenCount as number, pagesFetched: row.pagesFetched as number, pageLimit: row.pageLimit as number, complete: row.complete as boolean, gaps: row.gaps as string[] };
  }
  let walletEnrichment: Record<string, WalletEvidenceEnrichment> | undefined;
  if (root.walletEnrichment !== undefined) {
    const enrichmentRoot = objectRecord(root.walletEnrichment, "snapshot.walletEnrichment");
    walletEnrichment = {};
    for (const [address, raw] of Object.entries(enrichmentRoot)) {
      const row = objectRecord(raw, `snapshot.walletEnrichment.${address}`);
      walletEnrichment[address] = {
        pnlUsd: nullableNumber(row.pnlUsd, `snapshot.walletEnrichment.${address}.pnlUsd`),
        tradesAvailable: row.tradesAvailable === true,
      };
    }
  }
  const legacyLive = root.schemaVersion === 1 && root.source === "coingecko";
  const legacyGap = "schema-version-1 wallet evidence is withheld because it predates automated/infrastructure trader validation";
  const safeWallets = legacyLive ? wallets.map((wallet) => ({ ...wallet, realizedPnlUsd: null, winRatePercent: null, positiveTokenCount: 0 })) : wallets;
  const safeWalletEvidence = legacyLive ? walletEvidence.map((entry) => ({ ...entry, observations: [] })) : walletEvidence;
  const safeCoverage = legacyLive && coverage ? { ...coverage, complete: false, gaps: coverage.gaps.includes(legacyGap) ? coverage.gaps : [...coverage.gaps, legacyGap] } : coverage;
  return { schemaVersion: root.schemaVersion, generatedAt: root.generatedAt as string | null, source: root.source, analysisWindow: root.analysisWindow, wallets: safeWallets, tokens, walletEvidence: safeWalletEvidence, coverage: safeCoverage, walletEnrichment };
}

export function parseCoinGeckoSimplePriceResponse(value: unknown): CoinGeckoSimplePriceResponse {
  const root = objectRecord(value, "CoinGecko response");
  return Object.fromEntries(Object.entries(root).map(([id, raw]) => {
    const row = objectRecord(raw, `CoinGecko response.${id}`);
    for (const key of ["usd", "usd_24h_change", "usd_market_cap"]) {
      if (row[key] !== undefined && row[key] !== null && (typeof row[key] !== "number" || !Number.isFinite(row[key] as number))) {
        throw new ContractError(`CoinGecko response.${id}.${key} is invalid`);
      }
    }
    return [id, { usd: row.usd as number | null | undefined, usd_24h_change: row.usd_24h_change as number | null | undefined, usd_market_cap: row.usd_market_cap as number | null | undefined }];
  }));
}
