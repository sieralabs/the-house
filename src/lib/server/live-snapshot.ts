import { validCalendarTimestampString, type TokenSnapshot, type WalletTokenRecord } from "../contracts.ts";
import { buildUniverse, canonicalTokenId, HARD_CALL_BUDGET, MAX_RETRIES, type UniverseToken } from "../pipeline/index.ts";
import {
  createCoinGeckoRefreshBudget,
  fetchNetworkTokensMulti,
  fetchSolanaPoolMegafilter,
  fetchTokenTopTraders,
  fetchHoldersChart,
  fetchTopHolders,
  fetchTokenOhlcv,
  fetchWalletPnl,
  fetchWalletTrades,
  type CoinGeckoConfig,
  type CoinGeckoJsonApiResource,
  type CoinGeckoOnchainResponse,
} from "./coingecko.ts";

const SOLANA = "solana";
const MAX_POOL_REQUESTS_PER_PAGE = 3;
const RESERVED_WALLET_ENRICHMENT_CALLS = 25 * 2 * (MAX_RETRIES + 1);
const RESERVED_TRADER_CALLS = MAX_RETRIES + 1;
export const DEFAULT_UNIVERSE_LIMIT = 300;
export const MAX_UNIVERSE_LIMIT = 300;
export const DEFAULT_ANALYSIS_WINDOW = "30 days";

export interface LiveSnapshotInput {
  smallUniverse: boolean;
  universeLimit?: number;
  maxPages?: number;
  enrichWallets?: boolean;
  enrichTokens?: boolean;
}
export interface LiveSnapshotCoverage {
  targetUniverse: number;
  candidateCount: number;
  validatedTokenCount: number;
  pagesFetched: number;
  pageLimit: number;
  complete: boolean;
  gaps: string[];
}
export interface LiveSnapshotData {
  universe: UniverseToken[];
  tokens: TokenSnapshot[];
  records: WalletTokenRecord[];
  coverageGaps: string[];
  coverage: LiveSnapshotCoverage;
  analysisWindow: string;
  walletEnrichment: Map<string, { pnlUsd: number | null; tradesAvailable: boolean }>;
  tokenLogos: Record<string, string>;
}

function isUsableLogoUrl(value: unknown): value is string {
  return typeof value === "string" && value.startsWith("https://") && !value.includes("missing");
}

function finiteNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "") { const parsed = Number(value); return Number.isFinite(parsed) ? parsed : null; }
  return null;
}
function nonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
function tokenAddress(resource: CoinGeckoJsonApiResource): string | null {
  const attrs = resource.attributes;
  if (attrs && typeof attrs === "object" && !Array.isArray(attrs)) {
    for (const key of ["address", "token_address", "base_token_address"]) {
      const value = nonEmptyString(attrs[key]);
      if (value) return value;
    }
  }
  const relationship = resource.relationships?.base_token;
  if (relationship && typeof relationship === "object" && !Array.isArray(relationship)) {
    const data = (relationship as Record<string, unknown>).data;
    if (data && typeof data === "object" && !Array.isArray(data)) return nonEmptyString((data as Record<string, unknown>).id);
  }
  return null;
}
function poolToToken(resource: CoinGeckoJsonApiResource, included: CoinGeckoJsonApiResource[] = []): (UniverseToken & TokenSnapshot & { address: string }) | null {
  const attrs = resource.attributes;
  const relationship = resource.relationships?.base_token;
  const relationshipData = relationship && typeof relationship === "object" && !Array.isArray(relationship) ? (relationship as Record<string, unknown>).data : null;
  const relatedId = relationshipData && typeof relationshipData === "object" && !Array.isArray(relationshipData) ? nonEmptyString((relationshipData as Record<string, unknown>).id) : null;
  const related = relatedId ? included.find((item) => item.id === relatedId) : undefined;
  const address = relatedId ? (related ? tokenAddress(related) : null) : tokenAddress(resource);
  const id = (relatedId ?? nonEmptyString(resource.id))?.toLowerCase();
  const relatedAttrs = related?.attributes ?? {};
  const symbol = nonEmptyString(attrs.symbol) ?? nonEmptyString(relatedAttrs.symbol);
  const name = relatedId ? nonEmptyString(relatedAttrs.name) : nonEmptyString(attrs.name);
  if (!address || !id || !symbol || !name) return null;
  const priceUsd = finiteNumber(attrs.base_token_price_usd) ?? finiteNumber(attrs.price_usd);
  const change = finiteNumber(attrs.price_change_percentage_24h) ?? finiteNumber((attrs.price_change_percentage as Record<string, unknown> | undefined)?.h24);
  const marketCapUsd = finiteNumber(attrs.market_cap_usd) ?? finiteNumber(attrs.market_cap);
  return { address, id, symbol, name, mint: address, priceUsd, priceChange24hPercent: change, marketCapUsd };
}
const AUTOMATED_TRADE_COUNT_THRESHOLD = 10_000;
const INFRASTRUCTURE_DESCRIPTOR = /\b(mev|market[- ]?maker|liquidity|arbitrage|bot|wintermute|jump trading|alameda|pool|amm|router|vault|bridge|program|contract|exchange|cex)\b/i;

export interface TopTraderParseResult {
  record: WalletTokenRecord | null;
  rejection: "missing-fields" | "infrastructure-or-automation" | "unsupported-pnl" | null;
}

export function parseTopTraderRecord(resource: CoinGeckoJsonApiResource, token: UniverseToken, observedAt: string): TopTraderParseResult {
  const attrs = resource.attributes;
  const walletAddress = nonEmptyString(attrs.address) ?? nonEmptyString(attrs.wallet_address) ?? nonEmptyString(attrs.trader_address);
  const pnl = finiteNumber(attrs.realized_profit_usd) ?? finiteNumber(attrs.realized_pnl_usd) ?? finiteNumber(attrs.realized_profit) ?? finiteNumber(attrs.profit_usd) ?? finiteNumber(attrs.pnl_usd);
  const won = typeof attrs.won === "boolean" ? attrs.won : pnl !== null ? pnl > 0 : null;
  const timestamp = nonEmptyString(attrs.observed_at) ?? nonEmptyString(attrs.last_trade_at) ?? observedAt;
  const traderName = nonEmptyString(attrs.name);
  const traderLabel = nonEmptyString(attrs.label);
  const traderType = nonEmptyString(attrs.type);
  const totalBuyCount = finiteNumber(attrs.total_buy_count);
  const totalSellCount = finiteNumber(attrs.total_sell_count);
  const totalBuyUsd = finiteNumber(attrs.total_buy_usd);
  const totalSellUsd = finiteNumber(attrs.total_sell_usd);
  if (!walletAddress || pnl === null || won === null || !Number.isFinite(Date.parse(timestamp))) return { record: null, rejection: "missing-fields" };
  const descriptor = [traderName, traderLabel, traderType].filter(Boolean).join(" ");
  const tradeCount = (totalBuyCount ?? 0) + (totalSellCount ?? 0);
  if (INFRASTRUCTURE_DESCRIPTOR.test(descriptor) || tradeCount >= AUTOMATED_TRADE_COUNT_THRESHOLD) {
    return { record: null, rejection: "infrastructure-or-automation" };
  }
  const volumeUsd = Math.max(totalBuyUsd ?? 0, totalSellUsd ?? 0);
  if (volumeUsd > 0 && Math.abs(pnl) > volumeUsd * 1.000001) {
    return { record: null, rejection: "unsupported-pnl" };
  }
  return {
    record: {
      walletAddress,
      tokenId: token.id,
      realizedPnlUsd: pnl,
      won,
      observedAt: new Date(timestamp).toISOString(),
      traderName,
      traderLabel,
      traderType,
      totalBuyCount,
      totalSellCount,
      totalBuyUsd,
      totalSellUsd,
    },
    rejection: null,
  };
}

function topTraderRows(response: { data: CoinGeckoJsonApiResource[] | CoinGeckoJsonApiResource }): CoinGeckoJsonApiResource[] {
  if (Array.isArray(response.data)) return response.data;
  const traders = response.data.attributes.traders;
  if (!Array.isArray(traders)) return [];
  return traders.filter((item): item is CoinGeckoJsonApiResource => typeof item === "object" && item !== null && !Array.isArray(item)).map((item) => ({ id: String(item.id ?? item.attributes?.address ?? "trader"), type: "top_trader", attributes: (item.attributes && typeof item.attributes === "object" && !Array.isArray(item.attributes) ? item.attributes : item) as Record<string, unknown> }));
}

function responseIndicatesMoreResults(response: CoinGeckoOnchainResponse): boolean {
  const nextLink = response.links?.next;
  if (typeof nextLink === "string" && nextLink.trim()) return true;
  const meta = response.meta ?? {};
  for (const key of ["next_page", "nextPage", "next"]) {
    const value = meta[key];
    if (typeof value === "number" && Number.isFinite(value)) return true;
    if (typeof value === "string" && value.trim()) return true;
  }
  const page = finiteNumber(meta.page);
  const totalPages = finiteNumber(meta.total_pages) ?? finiteNumber(meta.totalPages);
  return page !== null && totalPages !== null && page < totalPages;
}

function createConcurrencyLimiter(maxConcurrency: number) {
  const limit = Math.max(1, Math.floor(maxConcurrency));
  let active = 0;
  const queue: Array<{ task: () => Promise<unknown>; priority: number; resolve: (value: unknown) => void; reject: (error: unknown) => void }> = [];
  const pump = () => {
    while (active < limit && queue.length > 0) {
      let bestIndex = 0;
      for (let index = 1; index < queue.length; index += 1) if (queue[index].priority < queue[bestIndex].priority) bestIndex = index;
      const [item] = queue.splice(bestIndex, 1);
      active += 1;
      Promise.resolve().then(item.task).then(item.resolve, item.reject).finally(() => {
        active -= 1;
        pump();
      });
    }
  };
  return function schedule<T>(task: () => Promise<T>, priority = 1): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      queue.push({ task, priority, resolve: resolve as (value: unknown) => void, reject });
      pump();
    });
  };
}

function deduplicateTokensByMint(tokens: Array<UniverseToken & TokenSnapshot & { address: string }>): Array<UniverseToken & TokenSnapshot & { address: string }> {
  const unique = new Map<string, UniverseToken & TokenSnapshot & { address: string }>();
  for (const token of tokens) {
    const key = token.address.trim().toLowerCase();
    if (!unique.has(key)) unique.set(key, token);
  }
  return [...unique.values()];
}

function responseNumber(value: unknown, keys: string[]): number | null {
  if (Array.isArray(value)) { for (const item of value) { const found = responseNumber(item, keys); if (found !== null) return found; } return null; }
  if (typeof value !== "object" || value === null) return null;
  const row = value as Record<string, unknown>;
  for (const key of keys) { const found = finiteNumber(row[key]); if (found !== null) return found; }
  for (const child of Object.values(row)) { const found = responseNumber(child, keys); if (found !== null) return found; }
  return null;
}

function responseRows(value: { data: CoinGeckoJsonApiResource[] | CoinGeckoJsonApiResource }): CoinGeckoJsonApiResource[] { return Array.isArray(value.data) ? value.data : [value.data]; }
function validTimeString(value: unknown): string | null {
  const time = nonEmptyString(value);
  return time && validCalendarTimestampString(time) ? time : null;
}
function validHolderCount(value: unknown): number | null {
  const count = finiteNumber(value);
  return count !== null && Number.isInteger(count) && count >= 0 ? count : null;
}
type TokenEnrichmentParse<T> = { points: T[]; rejected: number };

function nonNegativeNumber(value: unknown): number | null {
  const parsed = finiteNumber(value);
  return parsed !== null && parsed >= 0 ? parsed : null;
}

function parseOhlcvDetailed(response: { data: CoinGeckoJsonApiResource[] | CoinGeckoJsonApiResource }): TokenEnrichmentParse<NonNullable<TokenSnapshot["ohlcv"]>[number]> {
  const points: NonNullable<TokenSnapshot["ohlcv"]> = [];
  let rejected = 0;
  for (const row of responseRows(response)) {
    const attrs = row.attributes as Record<string, unknown>;
    if (Array.isArray(attrs.ohlcv_list)) {
      for (const item of attrs.ohlcv_list) {
        if (!Array.isArray(item) || item.length < 6) { rejected += 1; continue; }
        const values = item.map(finiteNumber);
        const timeMs = values[0] === null ? null : values[0] * 1000;
        const date = timeMs === null ? null : new Date(timeMs);
        const measurements = values.slice(1).map((value) => value !== null && value >= 0 ? value : null);
        if (values[0] !== null && date && Number.isFinite(date.getTime()) && measurements.every((value): value is number => value !== null)) {
          const time = date.toISOString();
          if (validCalendarTimestampString(time)) points.push({ time, open: measurements[0], high: measurements[1], low: measurements[2], close: measurements[3], volume: measurements[4] });
          else rejected += 1;
        } else rejected += 1;
      }
      continue;
    }
    const time = validTimeString(attrs.time) ?? validTimeString(attrs.timestamp);
    const values = ["open", "high", "low", "close", "volume"].map((key) => nonNegativeNumber(attrs[key]));
    if (time && values.every((value): value is number => value !== null)) points.push({ time, open: values[0], high: values[1], low: values[2], close: values[3], volume: values[4] });
    else if (["time", "timestamp", "open", "high", "low", "close", "volume"].some((key) => attrs[key] !== undefined)) rejected += 1;
  }
  return { points: points.slice(0, 100).sort((left, right) => new Date(left.time).getTime() - new Date(right.time).getTime()), rejected };
}

export function parseOhlcv(response: { data: CoinGeckoJsonApiResource[] | CoinGeckoJsonApiResource }): NonNullable<TokenSnapshot["ohlcv"]> {
  return parseOhlcvDetailed(response).points;
}

function parseHoldersDetailed(response: { data: CoinGeckoJsonApiResource[] | CoinGeckoJsonApiResource }): TokenEnrichmentParse<NonNullable<TokenSnapshot["holders"]>[number]> {
  const points: NonNullable<TokenSnapshot["holders"]> = [];
  let rejected = 0;
  for (const row of responseRows(response)) {
    const attrs = row.attributes as Record<string, unknown>;
    if (Array.isArray(attrs.token_holders_list)) {
      for (const point of attrs.token_holders_list) {
        if (!Array.isArray(point) || point.length < 2) { rejected += 1; continue; }
        const time = validTimeString(point[0]);
        const count = validHolderCount(point[1]);
        if (time && count !== null) points.push({ time, count });
        else rejected += 1;
      }
      continue;
    }
    const time = validTimeString(attrs.time) ?? validTimeString(attrs.timestamp);
    const count = validHolderCount(attrs.count) ?? validHolderCount(attrs.holders);
    if (time && count !== null) points.push({ time, count });
    else if (["time", "timestamp", "count", "holders"].some((key) => attrs[key] !== undefined)) rejected += 1;
  }
  return { points: points.slice(0, 100), rejected };
}

export function parseHolders(response: { data: CoinGeckoJsonApiResource[] | CoinGeckoJsonApiResource }): NonNullable<TokenSnapshot["holders"]> {
  return parseHoldersDetailed(response).points;
}

function validTopHolderShare(value: unknown): number | null {
  const share = finiteNumber(value);
  return share !== null && share >= 0 && share <= 100 ? share : null;
}

function parseTopHoldersDetailed(response: { data: CoinGeckoJsonApiResource[] | CoinGeckoJsonApiResource }): TokenEnrichmentParse<NonNullable<TokenSnapshot["topHolders"]>[number]> {
  const points: NonNullable<TokenSnapshot["topHolders"]> = [];
  let rejected = 0;
  for (const row of responseRows(response)) {
    const attrs = row.attributes as Record<string, unknown>;
    const holders = Array.isArray(attrs.holders) ? attrs.holders : [attrs];
    for (const holder of holders) {
      if (typeof holder !== "object" || holder === null || Array.isArray(holder)) { rejected += 1; continue; }
      const entry = holder as Record<string, unknown>;
      const address = nonEmptyString(entry.address) ?? nonEmptyString(entry.wallet_address);
      const shareValue = entry.share_percentage ?? entry.percentage;
      const sharePercent = shareValue === undefined || shareValue === null ? null : validTopHolderShare(shareValue);
      if (address && (shareValue === undefined || shareValue === null || sharePercent !== null)) points.push({ address, sharePercent });
      else rejected += 1;
    }
  }
  return { points: points.slice(0, 100), rejected };
}

export function parseTopHolders(response: { data: CoinGeckoJsonApiResource[] | CoinGeckoJsonApiResource }): NonNullable<TokenSnapshot["topHolders"]> {
  return parseTopHoldersDetailed(response).points;
}

export async function buildLiveSolanaSnapshot(input: LiveSnapshotInput, config: CoinGeckoConfig): Promise<LiveSnapshotData> {
  config = config.budget ? config : liveConfigWithBudget(config);
  const requestedLimit = input.universeLimit ?? DEFAULT_UNIVERSE_LIMIT;
  if (!Number.isInteger(requestedLimit) || requestedLimit < 1) throw new Error("Live universe limit must be a positive integer.");
  const limit = Math.min(requestedLimit, MAX_UNIVERSE_LIMIT);
  const requestedPageLimit = Math.min(input.maxPages ?? config.maxPages, config.maxPages);
  if (!Number.isInteger(requestedPageLimit) || requestedPageLimit < 1) throw new Error("Live universe page limit must be a positive integer.");
  const poolBudget = config.budget?.remaining ?? HARD_CALL_BUDGET - 1;
  const pageLimit = Math.min(requestedPageLimit, Math.max(1, Math.floor(Math.max(1, poolBudget - RESERVED_WALLET_ENRICHMENT_CALLS - RESERVED_TRADER_CALLS) / ((MAX_RETRIES + 1) * MAX_POOL_REQUESTS_PER_PAGE))));
  const gaps: string[] = [];
  const poolRows: CoinGeckoJsonApiResource[] = [];
  const includedRows: CoinGeckoJsonApiResource[] = [];
  const seenPoolIds = new Set<string>();
  let pagesFetched = 0;
  for (let page = 1; page <= pageLimit; page += 1) {
    const pools = await fetchSolanaPoolMegafilter({ networks: [SOLANA], page, sort: "h24_volume_usd_desc", include: "base_token" }, config);
    pagesFetched += 1;
    includedRows.push(...(pools.included ?? []));
    for (const pool of Array.isArray(pools.data) ? pools.data : []) {
      if (!seenPoolIds.has(pool.id)) { seenPoolIds.add(pool.id); poolRows.push(pool); }
    }
    const validatedSoFar = poolRows.map((pool) => poolToToken(pool, includedRows)).filter((token): token is NonNullable<ReturnType<typeof poolToToken>> => token !== null);
    if (buildUniverseSafeCount(validatedSoFar) >= limit) break;
    if (!Array.isArray(pools.data) || pools.data.length === 0) break;
  }
  const candidates = poolRows.map((pool) => poolToToken(pool, includedRows)).filter((token): token is NonNullable<ReturnType<typeof poolToToken>> => token !== null).filter((token) => {
    try { canonicalTokenId(token.id); return true; } catch { gaps.push(`${token.id}: invalid token id rejected from universe`); return false; }
  });
  const uniqueCandidates = deduplicateTokensByMint(candidates);
  if (uniqueCandidates.length === 0) throw new Error("Live Solana universe is empty after validation; refusing to refresh snapshot.");
  if (uniqueCandidates.length < limit) gaps.push(`solana-universe: only ${uniqueCandidates.length} validated tokens found after ${pagesFetched} page(s); target was ${limit}`);
  const universe = buildUniverse(uniqueCandidates, { smallUniverse: input.smallUniverse, smallUniverseLimit: limit, limit });
  const tokenById = new Map(uniqueCandidates.map((token) => [token.id, token]));
  const tokens: TokenSnapshot[] = universe.map(({ id }) => tokenById.get(id)).filter((token): token is NonNullable<typeof token> => token !== null).map((token) => ({ id: token.id, symbol: token.symbol, name: token.name, mint: token.mint, priceUsd: token.priceUsd, priceChange24hPercent: token.priceChange24hPercent, marketCapUsd: token.marketCapUsd }));
  const schedule = createConcurrencyLimiter(config.maxConcurrency);

  async function enrichToken(token: TokenSnapshot): Promise<void> {
    const address = token.mint;
    if (!address) { gaps.push(`${token.id}: token mint unavailable for enrichment`); return; }
    const loadOhlcv = async () => {
      let response;
      try { response = await schedule(() => fetchTokenOhlcv(SOLANA, address, "day", config), 2); } catch { gaps.push(`${token.id}: OHLCV endpoint unavailable`); return; }
      try {
        const parsed = parseOhlcvDetailed(response);
        token.ohlcv = parsed.points;
        if (token.ohlcv.length === 0) gaps.push(`${token.id}: OHLCV endpoint returned no candles`);
        else if (parsed.rejected > 0) gaps.push(`${token.id}: OHLCV response contained ${parsed.rejected} invalid candle(s); partial history retained`);
      } catch { gaps.push(`${token.id}: OHLCV endpoint returned invalid candles`); }
    };
    const loadHolders = async () => {
      let response;
      try { response = await schedule(() => fetchHoldersChart(SOLANA, address, config), 2); } catch { gaps.push(`${token.id}: holders chart endpoint unavailable`); return; }
      try {
        const parsed = parseHoldersDetailed(response);
        token.holders = parsed.points;
        if (token.holders.length === 0) gaps.push(`${token.id}: holders chart endpoint returned no history`);
        else if (parsed.rejected > 0) gaps.push(`${token.id}: holders chart response contained ${parsed.rejected} invalid point(s); partial history retained`);
      } catch { gaps.push(`${token.id}: holders chart endpoint returned invalid history`); }
    };
    const loadTopHolders = async () => {
      let response;
      try { response = await schedule(() => fetchTopHolders(SOLANA, address, config), 2); } catch { gaps.push(`${token.id}: top holders endpoint unavailable`); return; }
      try {
        const parsed = parseTopHoldersDetailed(response);
        token.topHolders = parsed.points;
        if (token.topHolders.length === 0) gaps.push(`${token.id}: top-holder snapshot unavailable or empty`);
        else if (parsed.rejected > 0) gaps.push(`${token.id}: top-holder response contained ${parsed.rejected} invalid row(s); partial snapshot retained`);
      } catch { gaps.push(`${token.id}: top holders endpoint returned invalid rows`); }
    };
    await Promise.all([loadOhlcv(), loadHolders(), loadTopHolders()]);
  }

  async function collectTopTraders(): Promise<WalletTokenRecord[]> {
    const results = await Promise.all(universe.map(async (token) => {
      const localGaps: string[] = [];
      const candidate = tokenById.get(token.id);
      if (!candidate) {
        localGaps.push(`${token.id}: token metadata missing`);
        return { mapped: [] as WalletTokenRecord[], localGaps };
      }
      let response;
      try {
        response = await schedule(() => fetchTokenTopTraders(SOLANA, candidate.address, config), 0);
      } catch (error) {
        localGaps.push(`${token.id}: top-trader fetch failed (${error instanceof Error ? error.message : "unknown"})`);
        return { mapped: [] as WalletTokenRecord[], localGaps };
      }
      if (responseIndicatesMoreResults(response)) localGaps.push(`${token.id}: top-trader response truncated; continuation is not documented for this endpoint`);
      const parsedRows = topTraderRows(response).map((row) => parseTopTraderRecord(row, token, new Date().toISOString()));
      const mapped = parsedRows.map((row) => row.record).filter((row): row is WalletTokenRecord => row !== null);
      const excludedRows = parsedRows.filter((row) => row.rejection === "infrastructure-or-automation" || row.rejection === "unsupported-pnl").length;
      if (excludedRows > 0) localGaps.push(`${token.id}: ${excludedRows} automated, infrastructure, or unsupported top-trader row(s) excluded from wallet evidence`);
      if (mapped.length === 0) localGaps.push(`${token.id}: no top-trader rows passed wallet, realized-PnL, activity, and timestamp validation`);
      return { mapped, localGaps };
    }));
    const output: WalletTokenRecord[] = [];
    for (const result of results) {
      gaps.push(...result.localGaps);
      output.push(...result.mapped);
    }
    return output;
  }

  async function enrichWallets(records: WalletTokenRecord[]): Promise<Map<string, { pnlUsd: number | null; tradesAvailable: boolean }>> {
    const output = new Map<string, { pnlUsd: number | null; tradesAvailable: boolean }>();
    const walletAddresses = input.enrichWallets ? [...new Set(records.map((record) => record.walletAddress))].slice(0, 25) : [];
    await Promise.all(walletAddresses.map(async (walletAddress) => {
      const loadPnl = async () => {
        try {
          const pnl = await schedule(() => fetchWalletPnl(SOLANA, walletAddress, config), 1);
          return responseNumber(pnl, ["realized_profit_usd", "realized_pnl_usd", "total_pnl_usd", "pnl_usd"]);
        } catch {
          gaps.push(`${walletAddress}: wallet PnL endpoint unavailable`);
          return null;
        }
      };
      const loadTrades = async () => {
        try {
          const trades = await schedule(() => fetchWalletTrades(SOLANA, walletAddress, config), 1);
          return Array.isArray(trades.data) ? trades.data.length > 0 : Boolean(trades.data);
        } catch {
          gaps.push(`${walletAddress}: wallet trades endpoint unavailable`);
          return false;
        }
      };
      const [pnlUsd, tradesAvailable] = await Promise.all([loadPnl(), loadTrades()]);
      output.set(walletAddress, { pnlUsd, tradesAvailable });
    }));
    return output;
  }

  const records = await collectTopTraders();
  const walletEnrichmentPromise = enrichWallets(records);
  const tokenEnrichmentPromise = input.enrichTokens ? Promise.all(tokens.map(enrichToken)) : Promise.resolve([] as void[]);
  const walletEnrichment = await walletEnrichmentPromise;
  await tokenEnrichmentPromise;
  const tokenLogos: Record<string, string> = {};
  for (const row of includedRows) {
    if (!row || typeof row !== "object") continue;
    const attrs = (row as { attributes?: unknown }).attributes;
    if (!attrs || typeof attrs !== "object" || Array.isArray(attrs)) continue;
    const addr = tokenAddress(row);
    const img = nonEmptyString((attrs as Record<string, unknown>).image_url);
    if (addr && isUsableLogoUrl(img)) {
      tokenLogos[addr] = img;
    }
  }
  const coverage: LiveSnapshotCoverage = { targetUniverse: limit, candidateCount: poolRows.length, validatedTokenCount: universe.length, pagesFetched, pageLimit, complete: universe.length >= limit && gaps.length === 0, gaps: [...gaps] };
  return { universe, tokens, records, coverageGaps: gaps, coverage, analysisWindow: DEFAULT_ANALYSIS_WINDOW, walletEnrichment, tokenLogos };
}

/**
 * Best-effort batched logo lookup for live snapshots. Fetches up to 30 Solana
 * mints per CoinGecko call and optionally checks Helius DAS image MIME assets
 * for any remaining missing mints without failing snapshot publication.
 */
export async function collectSnapshotTokenLogos(
  mints: string[],
  seedLogos: Record<string, string>,
  config: CoinGeckoConfig,
  env: NodeJS.ProcessEnv = process.env,
): Promise<Record<string, string>> {
  const logos: Record<string, string> = {};
  for (const [mint, url] of Object.entries(seedLogos)) {
    if (isUsableLogoUrl(url)) logos[mint] = url;
  }

  const uniqueMints = [...new Set(mints.filter((mint) => Boolean(mint)))];
  const pendingCg = uniqueMints.filter((mint) => !logos[mint]);
  for (let i = 0; i < pendingCg.length; i += 30) {
    const chunk = pendingCg.slice(i, i + 30);
    if ((config.budget?.remaining ?? 1) < 1) break;
    try {
      const response = await fetchNetworkTokensMulti(SOLANA, chunk, config);
      const rows = Array.isArray(response.data) ? response.data : [response.data];
      for (const row of rows) {
        const addr = tokenAddress(row);
        const img = nonEmptyString(row.attributes?.image_url);
        if (addr && isUsableLogoUrl(img)) {
          logos[addr] = img;
        }
      }
    } catch {
      // Best-effort logo hydration must never block snapshot publishing.
    }
  }

  const heliusKey = env.HELIUS_API_KEY?.trim();
  const stillMissing = uniqueMints.filter((mint) => !logos[mint]);
  if (heliusKey && stillMissing.length > 0) {
    for (let i = 0; i < stillMissing.length; i += 100) {
      const chunk = stillMissing.slice(i, i + 100);
      try {
        const response = await fetch(
          `https://mainnet.helius-rpc.com/?api-key=${encodeURIComponent(heliusKey)}`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              jsonrpc: "2.0",
              id: "house-logos",
              method: "getAssetBatch",
              params: { ids: chunk },
            }),
            cache: "no-store",
            signal: AbortSignal.timeout(10_000),
          },
        );
        if (!response.ok) continue;
        const body = (await response.json()) as {
          result?: Array<{
            id?: unknown;
            content?: {
              files?: Array<{ mime?: unknown; cdn_uri?: unknown; uri?: unknown }>;
            };
          } | null>;
        };
        for (const item of body.result ?? []) {
          if (!item || typeof item.id !== "string") continue;
          const files = item.content?.files ?? [];
          for (const file of files) {
            const mime = typeof file.mime === "string" ? file.mime : "";
            if (!mime.startsWith("image/")) continue;
            const selected = isUsableLogoUrl(file.cdn_uri)
              ? file.cdn_uri
              : isUsableLogoUrl(file.uri)
                ? file.uri
                : null;
            if (selected) {
              logos[item.id] = selected;
              break;
            }
          }
        }
      } catch {
        // Ignore transient Helius logo lookup errors.
      }
    }
  }

  return logos;
}

function buildUniverseSafeCount(tokens: UniverseToken[]): number {
  return new Set(tokens.flatMap((token) => { try { return [canonicalTokenId(token.id)]; } catch { return []; } })).size;
}


export function liveConfigWithBudget(config: Omit<CoinGeckoConfig, "budget">): CoinGeckoConfig {
  return { ...config, budget: createCoinGeckoRefreshBudget() };
}
