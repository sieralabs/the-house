import { mkdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { HouseSnapshot, RankedWallet, SnapshotCoverage, TokenSnapshot, WalletEvidence, WalletEvidenceEnrichment, WalletSnapshot, WalletTokenRecord } from "../contracts";

export const HARD_CALL_BUDGET = 5000;
export const MAX_RETRIES = 2;
export const MAX_REQUESTS_PER_PAGE = 250;
export const MAX_CONCURRENCY = 8;

export interface UniverseToken { id: string; symbol: string; name: string; priority?: number; }
export interface UniverseOptions { limit?: number; smallUniverse?: boolean; smallUniverseLimit?: number; }
export interface TopTraderPage { records: WalletTokenRecord[]; nextPage?: number; }
export type TopTraderFetcher = (token: UniverseToken, page: number) => Promise<TopTraderPage>;
export interface IngestOptions { maxPages?: number; requestsPerPage?: number; retries?: number; concurrency?: number; }
export interface WalletEnrichment { address: string; label?: string | null; tags?: string[]; firstSeenAt?: string | null; }
export type WalletEnricher = (address: string) => Promise<WalletEnrichment>;
export interface EnrichedWallet extends RankedWallet { enrichment: WalletEnrichment | null; }
export interface OverlapResult { walletAddress: string; tokenIds: string[]; overlapCount: number; }
export interface ConcentrationDistribution { shares: number[]; buckets: Record<"0-25" | "25-50" | "50-75" | "75-100", number>; gini: number; }
export interface SensitivityRow { threshold: 2 | 3 | 5; walletCount: number; wallets: string[]; }
export interface LabelledBreakdown { label: string; walletCount: number; recordCount: number; realizedPnlUsd: number; profitShare: number; }

export function canonicalTokenId(raw: string): string { const value = raw.trim().toLowerCase(); if (!value || /[^a-z0-9:_-]/.test(value)) throw new Error("Invalid token id"); return value; }
export function canonicalWalletAddress(raw: string): string { const value = raw.trim(); if (!value) throw new Error("Invalid wallet address"); return value; }
export function deduplicateRecords(records: WalletTokenRecord[]): WalletTokenRecord[] {
  const byWalletToken = new Map<string, WalletTokenRecord>();
  for (const raw of records) {
    const record = { ...raw, walletAddress: canonicalWalletAddress(raw.walletAddress), tokenId: canonicalTokenId(raw.tokenId) };
    const key = `${record.walletAddress}|${record.tokenId}`;
    const existing = byWalletToken.get(key);
    // Provider rows are wallet-token aggregates. Pagination or replay must never
    // sum the same aggregate twice; retain the larger supported absolute aggregate.
    if (!existing || Math.abs(record.realizedPnlUsd) > Math.abs(existing.realizedPnlUsd) || (record.realizedPnlUsd === existing.realizedPnlUsd && record.observedAt > existing.observedAt)) {
      byWalletToken.set(key, record);
    }
  }
  return [...byWalletToken.values()];
}
export function tokenOverlap(left: WalletTokenRecord[], right: WalletTokenRecord[]): string[] { const a = new Set(left.map((r) => canonicalTokenId(r.tokenId))); return [...new Set(right.map((r) => canonicalTokenId(r.tokenId)).filter((id) => a.has(id)))].sort(); }
export function profitShare(records: WalletTokenRecord[]): Map<string, number> { const totals = new Map<string, number>(); for (const record of records) { const wallet = canonicalWalletAddress(record.walletAddress); totals.set(wallet, (totals.get(wallet) ?? 0) + Math.max(0, record.realizedPnlUsd)); } const total = [...totals.values()].reduce((sum, value) => sum + value, 0); return new Map([...totals.entries()].map(([wallet, value]) => [wallet, total === 0 ? 0 : value / total])); }
export function rankWallets(records: WalletTokenRecord[]): RankedWallet[] { const clean = deduplicateRecords(records); const share = profitShare(clean); const byWallet = new Map<string, WalletTokenRecord[]>(); for (const record of clean) byWallet.set(record.walletAddress, [...(byWallet.get(record.walletAddress) ?? []), record]); return [...byWallet.entries()].map(([walletAddress, rows]) => ({ walletAddress, score: rows.reduce((sum, row) => sum + row.realizedPnlUsd, 0) * (rows.filter((r) => r.won).length / Math.max(rows.length, 1)), overlapCount: new Set(rows.map((r) => canonicalTokenId(r.tokenId))).size, profitShare: share.get(walletAddress) ?? 0 })).sort((a, b) => b.score - a.score || a.walletAddress.localeCompare(b.walletAddress)); }
export function utcWindow(start: string, end: string): { start: string; end: string } { const startDate = new Date(start); const endDate = new Date(end); if (!Number.isFinite(startDate.getTime()) || !Number.isFinite(endDate.getTime()) || startDate >= endDate) throw new Error("Invalid UTC window"); return { start: startDate.toISOString(), end: endDate.toISOString() }; }
export function completeness<T>(expected: string[], received: T[], key: (item: T) => string): { complete: boolean; missing: string[] } { const receivedKeys = new Set(received.map(key)); const missing = [...new Set(expected)].filter((id) => !receivedKeys.has(id)); return { complete: missing.length === 0, missing }; }
export function callBudget(pages: number, requestsPerPage: number, retries = MAX_RETRIES): number { if (![pages, requestsPerPage, retries].every(Number.isInteger) || pages < 0 || requestsPerPage < 0 || retries < 0) throw new Error("Invalid call budget inputs"); const calls = pages * requestsPerPage * (retries + 1); if (calls > HARD_CALL_BUDGET) throw new Error(`Call budget ${calls} exceeds hard limit ${HARD_CALL_BUDGET}`); return calls; }

export function buildUniverse(tokens: UniverseToken[], options: UniverseOptions = {}): UniverseToken[] {
  const limit = options.smallUniverse ? (options.smallUniverseLimit ?? 5) : (options.limit ?? tokens.length);
  if (!Number.isInteger(limit) || limit < 1) throw new Error("Universe limit must be a positive integer");
  const unique = new Map<string, UniverseToken>();
  for (const token of tokens) { const id = canonicalTokenId(token.id); if (!unique.has(id)) unique.set(id, { ...token, id, symbol: token.symbol.trim(), name: token.name.trim() }); }
  return [...unique.values()].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0) || a.id.localeCompare(b.id)).slice(0, limit);
}

async function withRetries<T>(operation: () => Promise<T>, retries: number): Promise<T> { let lastError: unknown; for (let attempt = 0; attempt <= retries; attempt += 1) { try { return await operation(); } catch (error) { lastError = error; } } throw lastError; }
export async function ingestTopTraders(universe: UniverseToken[], fetchPage: TopTraderFetcher, options: IngestOptions = {}): Promise<WalletTokenRecord[]> {
  const maxPages = options.maxPages ?? 1; const requestsPerPage = options.requestsPerPage ?? 1; const retries = options.retries ?? MAX_RETRIES; const concurrency = Math.min(options.concurrency ?? MAX_CONCURRENCY, MAX_CONCURRENCY);
  if (!Number.isInteger(maxPages) || maxPages < 1 || !Number.isInteger(requestsPerPage) || requestsPerPage < 1) throw new Error("Invalid ingest bounds"); callBudget(maxPages, requestsPerPage, retries);
  const output: WalletTokenRecord[] = []; let cursor = 0;
  async function consume(token: UniverseToken): Promise<void> { let page = 1; for (; page <= maxPages;) { const result = await withRetries(() => fetchPage(token, page), retries); output.push(...result.records); if (result.nextPage === undefined) break; page = result.nextPage; } }
  while (cursor < universe.length) { const batch = universe.slice(cursor, cursor + concurrency); await Promise.all(batch.map(consume)); cursor += batch.length; }
  return deduplicateRecords(output);
}

export function crossTokenRepeatWalletOverlap(records: WalletTokenRecord[]): OverlapResult[] { const byWallet = new Map<string, Set<string>>(); for (const record of deduplicateRecords(records)) { const set = byWallet.get(record.walletAddress) ?? new Set<string>(); set.add(record.tokenId); byWallet.set(record.walletAddress, set); } return [...byWallet.entries()].map(([walletAddress, ids]) => ({ walletAddress, tokenIds: [...ids].sort(), overlapCount: ids.size })).sort((a, b) => b.overlapCount - a.overlapCount || a.walletAddress.localeCompare(b.walletAddress)); }
export function shareOfTopTraderProfit(records: WalletTokenRecord[]): Map<string, number> { return profitShare(records); }
export function concentrationDistribution(records: WalletTokenRecord[]): ConcentrationDistribution { const shares = [...profitShare(records).values()].sort((a, b) => a - b); const buckets = { "0-25": 0, "25-50": 0, "50-75": 0, "75-100": 0 }; for (const share of shares) buckets[share < .25 ? "0-25" : share < .5 ? "25-50" : share < .75 ? "50-75" : "75-100"] += 1; const total = shares.reduce((a, b) => a + b, 0) || 1; const gini = shares.length ? shares.reduce((sum, value, index) => sum + (2 * (index + 1) - shares.length - 1) * value, 0) / (shares.length * total) : 0; return { shares, buckets, gini };
}
export function sensitivityByOverlap(records: WalletTokenRecord[]): SensitivityRow[] { const overlap = crossTokenRepeatWalletOverlap(records); return ([2, 3, 5] as const).map((threshold) => ({ threshold, walletCount: overlap.filter((row) => row.overlapCount >= threshold).length, wallets: overlap.filter((row) => row.overlapCount >= threshold).map((row) => row.walletAddress) })); }
export function labelledBreakdown(records: WalletTokenRecord[], labels: Record<string, string> = {}): LabelledBreakdown[] { const clean = deduplicateRecords(records); const groups = new Map<string, WalletTokenRecord[]>(); for (const row of clean) { const label = labels[row.walletAddress] ?? "unlabelled"; groups.set(label, [...(groups.get(label) ?? []), row]); } const shares = profitShare(clean); return [...groups.entries()].map(([label, rows]) => { const wallets = [...new Set(rows.map((r) => r.walletAddress))]; return { label, walletCount: wallets.length, recordCount: rows.length, realizedPnlUsd: rows.reduce((sum, r) => sum + r.realizedPnlUsd, 0), profitShare: wallets.reduce((sum, wallet) => sum + (shares.get(wallet) ?? 0), 0) }; }).sort((a, b) => b.realizedPnlUsd - a.realizedPnlUsd || a.label.localeCompare(b.label)); }
export async function enrichWallets(wallets: RankedWallet[], enricher: WalletEnricher, concurrency = MAX_CONCURRENCY): Promise<EnrichedWallet[]> { const output: EnrichedWallet[] = []; for (let i = 0; i < wallets.length; i += Math.max(1, concurrency)) { const batch = wallets.slice(i, i + Math.max(1, concurrency)); output.push(...await Promise.all(batch.map(async (wallet) => ({ ...wallet, enrichment: await enricher(wallet.walletAddress) })))); } return output; }

export function houseSnapshotFromRecords(records: WalletTokenRecord[], tokens: TokenSnapshot[], analysisWindow: string, generatedAt = new Date().toISOString(), source: HouseSnapshot["source"] = "coingecko", coverage?: SnapshotCoverage, walletEnrichment?: Map<string, WalletEvidenceEnrichment>): HouseSnapshot {
  const ranked = rankWallets(records);
  const clean = deduplicateRecords(records);
  const recordsByWallet = new Map<string, WalletTokenRecord[]>();
  for (const record of clean) recordsByWallet.set(record.walletAddress, [...(recordsByWallet.get(record.walletAddress) ?? []), record]);
  const symbols = new Map(tokens.map((token) => [canonicalTokenId(token.id), token.symbol]));
  const wallets: WalletSnapshot[] = ranked.map((wallet, index) => {
    const rows = recordsByWallet.get(wallet.walletAddress) ?? [];
    return { address: wallet.walletAddress, rank: index + 1, realizedPnlUsd: rows.reduce((sum, row) => sum + row.realizedPnlUsd, 0), winRatePercent: null, tokenCount: wallet.overlapCount, positiveTokenCount: new Set(rows.filter((row) => row.won && row.realizedPnlUsd > 0).map((row) => canonicalTokenId(row.tokenId))).size };
  });
  const walletEvidence: WalletEvidence[] = wallets.map((wallet) => ({ address: wallet.address, analysisWindow, quoteCurrency: "USD", pnlMethod: "realized trade PnL from snapshot", observations: (recordsByWallet.get(wallet.address) ?? []).map((record) => { const enrichment = walletEnrichment?.get(wallet.address); return { tokenId: record.tokenId, tokenSymbol: symbols.get(record.tokenId) ?? record.tokenId, userPnlUsd: enrichment?.pnlUsd ?? null, repeatWinnerPnlUsd: record.realizedPnlUsd, userExitedBeforeWinner: enrichment?.pnlUsd !== null && enrichment?.pnlUsd !== undefined ? enrichment.pnlUsd < 0 && record.realizedPnlUsd > 0 : null }; }) }));
  const persistedEnrichment = walletEnrichment ? Object.fromEntries(walletEnrichment.entries()) : undefined;
  return { schemaVersion: 2, generatedAt, source, analysisWindow, wallets, tokens, walletEvidence, ...(coverage ? { coverage } : {}), ...(persistedEnrichment ? { walletEnrichment: persistedEnrichment } : {}) };
}

export async function writeVersionedSnapshot(snapshot: HouseSnapshot, directory: string, version = snapshot.generatedAt?.replace(/[:.]/g, "-") ?? "undated"): Promise<string> { await mkdir(directory, { recursive: true }); const path = join(directory, `snapshot-${version}.json`); const temporary = `${path}.tmp-${process.pid}`; await writeFile(temporary, `${JSON.stringify(snapshot, null, 2)}\n`, { mode: 0o644 }); await rename(temporary, path); await writeFile(join(directory, "latest.json"), `${JSON.stringify(snapshot, null, 2)}\n`, { mode: 0o644 }); return path; }
