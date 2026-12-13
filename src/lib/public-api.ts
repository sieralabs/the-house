import type { HouseSnapshot, SnapshotCoverage, SnapshotSource, TokenSnapshot, WalletEvidence, WalletVerdict } from "@/lib/contracts";
import { isWalletPnlStatisticalOutlier, positivePnlOutlierThreshold, positiveTokenOutcomeCount, topTraderProfitShare } from "@/lib/analytics";
import { comparisonEvidenceForWallet, evaluateWalletEvidence } from "@/lib/server/wallet-verdict";
import { summarizeCoverageGaps } from "@/lib/weekly";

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

export interface PublicWatchlistResponse extends PublicApiMeta {
  qualification: {
    minimumPositiveTokens: 3;
    positiveAggregatePnlRequired: true;
    statisticalOutliersExcluded: true;
  };
  totalQualified: number;
  excludedOutliers: number;
  wallets: PublicWalletRow[];
}

export interface PublicTokenRow extends TokenSnapshot {
  evidenceRows: number;
}

export interface PublicTokensResponse extends PublicApiMeta {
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

export interface PublicWeeklyResponse extends PublicApiMeta {
  repeatWinnerScreen: {
    minimumPositiveTokens: 3;
    winners: Array<{
      address: string;
      positiveTokenCount: number;
      realizedPnlUsd: number | null;
      winRatePercent: null;
    }>;
  };
  profitShare: ReturnType<typeof topTraderProfitShare>;
  coverageSummary: {
    targetUniverse: number | null;
    validatedTokenCount: number | null;
    pagesFetched: number | null;
    complete: boolean | null;
    gaps: string[];
  };
  limitations: string[];
}

export interface PublicWalletResponse extends PublicApiMeta {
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

function provenance(snapshot: HouseSnapshot): Omit<PublicApiMeta, "coverage"> {
  return {
    generatedAt: snapshot.generatedAt,
    source: snapshot.source,
    analysisWindow: snapshot.analysisWindow,
  };
}

function summarizedCoverage(snapshot: HouseSnapshot): SnapshotCoverage | null {
  if (!snapshot.coverage) return null;
  return {
    ...snapshot.coverage,
    gaps: summarizeCoverageGaps(snapshot.coverage.gaps),
  };
}

export function publicApiError(snapshot: HouseSnapshot, error: string): PublicApiMeta & { error: string } {
  return { error, ...provenance(snapshot), coverage: summarizedCoverage(snapshot) };
}

function positiveCount(snapshot: HouseSnapshot, wallet: HouseSnapshot["wallets"][number]): number {
  return wallet.positiveTokenCount ?? positiveTokenOutcomeCount(snapshot, wallet.address);
}

function evidenceRows(snapshot: HouseSnapshot, address: string): number {
  return snapshot.walletEvidence.find((entry) => entry.address === address)?.observations.length ?? 0;
}

function walletRow(snapshot: HouseSnapshot, wallet: HouseSnapshot["wallets"][number], rank: number): PublicWalletRow {
  return {
    rank,
    snapshotRank: wallet.rank,
    address: wallet.address,
    realizedPnlUsd: wallet.realizedPnlUsd,
    winRatePercent: null,
    tokenCount: wallet.tokenCount,
    positiveTokenCount: positiveCount(snapshot, wallet),
    evidenceRows: evidenceRows(snapshot, wallet.address),
  };
}

export type WatchlistSortMode = "recurrence" | "pnl";

export interface QualifiedWatchlistRankInfo {
  watchlistRank: number | null;
  pnlRank: number | null;
  totalQualified: number;
  totalWallets: number;
  snapshotRank: number | null;
}

export function qualifiedRepeatWinnerList(
  snapshot: HouseSnapshot,
  sortBy: WatchlistSortMode = "recurrence",
) {
  const threshold = positivePnlOutlierThreshold(snapshot.wallets);
  const positiveWinners = snapshot.wallets.filter(
    (wallet) =>
      positiveCount(snapshot, wallet) >= 3 &&
      wallet.realizedPnlUsd !== null &&
      Number.isFinite(wallet.realizedPnlUsd) &&
      wallet.realizedPnlUsd > 0,
  );
  const excludedOutliers = positiveWinners.filter((wallet) =>
    isWalletPnlStatisticalOutlier(wallet, threshold),
  ).length;
  const baseQualified = positiveWinners.filter(
    (wallet) => !isWalletPnlStatisticalOutlier(wallet, threshold),
  );
  const qualified =
    sortBy === "recurrence"
      ? [...baseQualified].sort((a, b) => {
          const countDiff = positiveCount(snapshot, b) - positiveCount(snapshot, a);
          if (countDiff !== 0) return countDiff;
          return (b.realizedPnlUsd ?? 0) - (a.realizedPnlUsd ?? 0);
        })
      : [...baseQualified].sort(
          (a, b) => (b.realizedPnlUsd ?? 0) - (a.realizedPnlUsd ?? 0),
        );
  return { qualified, excludedOutliers };
}

/**
 * Computes a wallet's 1-based recurrence rank (default) and PnL rank within the
 * N >= 3 repeat-winner watchlist alongside its raw snapshot rank.
 */
export function qualifiedRepeatWinnerRank(
  snapshot: HouseSnapshot,
  address: string,
): QualifiedWatchlistRankInfo {
  const { qualified: byRecurrence } = qualifiedRepeatWinnerList(snapshot, "recurrence");
  const { qualified: byPnl } = qualifiedRepeatWinnerList(snapshot, "pnl");
  const recIndex = byRecurrence.findIndex((wallet) => wallet.address === address);
  const pnlIndex = byPnl.findIndex((wallet) => wallet.address === address);
  const rawWallet = snapshot.wallets.find((wallet) => wallet.address === address);
  return {
    watchlistRank: recIndex >= 0 ? recIndex + 1 : null,
    pnlRank: pnlIndex >= 0 ? pnlIndex + 1 : null,
    totalQualified: byRecurrence.length,
    totalWallets: snapshot.wallets.length,
    snapshotRank: rawWallet?.rank ?? null,
  };
}

export function publicWatchlist(
  snapshot: HouseSnapshot,
  limit = 5,
  sortBy: WatchlistSortMode = "recurrence",
): PublicWatchlistResponse {
  const { qualified, excludedOutliers } = qualifiedRepeatWinnerList(snapshot, sortBy);
  return {
    ...provenance(snapshot),
    qualification: {
      minimumPositiveTokens: 3,
      positiveAggregatePnlRequired: true,
      statisticalOutliersExcluded: true,
    },
    totalQualified: qualified.length,
    excludedOutliers,
    wallets: qualified.slice(0, limit).map((wallet, index) => walletRow(snapshot, wallet, index + 1)),
    coverage: summarizedCoverage(snapshot),
  };
}

export interface TokenQuery { search: string; page: number; pageSize: number }

export function parseTokenQuery(searchParams: URLSearchParams): TokenQuery | { error: string } {
  const rawPage = searchParams.get("page") ?? "1";
  const rawPageSize = searchParams.get("pageSize") ?? "25";
  if (!/^\d+$/.test(rawPage) || !/^\d+$/.test(rawPageSize)) return { error: "page and pageSize must be positive integers." };
  const page = Number(rawPage);
  const pageSize = Number(rawPageSize);
  if (!Number.isSafeInteger(page) || !Number.isSafeInteger(pageSize)) return { error: "page and pageSize must be positive integers." };
  if (page < 1) return { error: "page must be at least 1." };
  if (pageSize < 1 || pageSize > 100) return { error: "pageSize must be between 1 and 100." };
  return { search: (searchParams.get("search") ?? "").trim().toLowerCase(), page, pageSize };
}

function usableOhlcv(token: TokenSnapshot): boolean {
  const points = token.ohlcv ?? [];
  return points.length === 1 || points.some((point) => point.close > 0);
}

export function publicTokens(snapshot: HouseSnapshot, query: TokenQuery): PublicTokensResponse {
  const evidenceByToken = new Map<string, number>();
  for (const entry of snapshot.walletEvidence) {
    for (const observation of entry.observations) evidenceByToken.set(observation.tokenId, (evidenceByToken.get(observation.tokenId) ?? 0) + 1);
  }
  const filtered = query.search ? snapshot.tokens.filter((token) => [token.id, token.symbol, token.name, token.mint ?? ""].some((value) => value.toLowerCase().includes(query.search))) : snapshot.tokens;
  const totalPages = Math.max(1, Math.ceil(filtered.length / query.pageSize));
  const page = Math.min(query.page, totalPages);
  const tokens = filtered.slice((page - 1) * query.pageSize, page * query.pageSize).map((token) => ({ ...token, evidenceRows: evidenceByToken.get(token.id) ?? 0 }));
  return {
    ...provenance(snapshot),
    query: { ...query, page },
    total: filtered.length,
    totalPages,
    coverageCounts: {
      ohlcvPaths: snapshot.tokens.filter(usableOhlcv).length,
      topHolderSnapshots: snapshot.tokens.filter((token) => (token.topHolders?.length ?? 0) > 0).length,
      houseSold: snapshot.tokens.filter((token) => token.houseSoldPercent !== null && token.houseSoldPercent !== undefined).length,
      totalTokens: snapshot.tokens.length,
    },
    tokens,
    coverage: summarizedCoverage(snapshot),
  };
}

export function publicWeekly(snapshot: HouseSnapshot): PublicWeeklyResponse {
  const { qualified } = qualifiedRepeatWinnerList(snapshot, "recurrence");
  const winners = qualified.slice(0, 10).map((wallet) => ({
    address: wallet.address,
    positiveTokenCount: positiveCount(snapshot, wallet),
    realizedPnlUsd: wallet.realizedPnlUsd,
    winRatePercent: null,
  }));
  const coverage = summarizedCoverage(snapshot);
  return {
    ...provenance(snapshot),
    repeatWinnerScreen: { minimumPositiveTokens: 3, winners },
    profitShare: topTraderProfitShare(snapshot),
    coverageSummary: {
      targetUniverse: coverage?.targetUniverse ?? null,
      validatedTokenCount: coverage?.validatedTokenCount ?? null,
      pagesFetched: coverage?.pagesFetched ?? null,
      complete: coverage?.complete ?? null,
      gaps: coverage?.gaps ?? [],
    },
    limitations: [
      "A weekly comparison requires snapshots from multiple weeks; week-over-week change is unavailable from a point-in-time snapshot.",
      "Win rate is unavailable because the current snapshot does not support a complete per-wallet outcome denominator.",
      "Realized PnL depends on the declared analysis window and provider coverage.",
    ],
    coverage,
  };
}

export function publicWallet(snapshot: HouseSnapshot, address: string): PublicWalletResponse {
  const wallet = snapshot.wallets.find((item) => item.address === address) ?? null;
  const threshold = positivePnlOutlierThreshold(snapshot.wallets);
  const unsupportedOutlier = wallet ? isWalletPnlStatisticalOutlier(wallet, threshold) : false;
  const evidence = unsupportedOutlier ? null : comparisonEvidenceForWallet(snapshot, address);
  const evaluated = evaluateWalletEvidence(evidence, snapshot.analysisWindow);
  const qualifiedRepeatWinner = wallet !== null && positiveCount(snapshot, wallet) >= 3 && wallet.realizedPnlUsd !== null && Number.isFinite(wallet.realizedPnlUsd) && wallet.realizedPnlUsd > 0 && !unsupportedOutlier;
  return {
    ...provenance(snapshot),
    address,
    verdict: evaluated.verdict,
    reason: unsupportedOutlier ? "This wallet is a statistical outlier in the beta provider data, so its evidence is withheld pending independent verification." : evaluated.reason,
    qualifiedRepeatWinner,
    wallet: wallet ? {
      address: wallet.address,
      rank: wallet.rank,
      realizedPnlUsd: unsupportedOutlier ? null : wallet.realizedPnlUsd,
      winRatePercent: null,
      tokenCount: wallet.tokenCount,
      positiveTokenCount: positiveCount(snapshot, wallet),
    } : null,
    evidence,
    coverage: summarizedCoverage(snapshot),
  };
}
