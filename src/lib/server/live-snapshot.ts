import type { TokenSnapshot, WalletTokenRecord } from "../contracts.ts";
import { buildUniverse, type UniverseToken } from "../pipeline/index.ts";
import {
  createCoinGeckoRefreshBudget,
  fetchSolanaPoolMegafilter,
  fetchTokenTopTraders,
  type CoinGeckoConfig,
  type CoinGeckoJsonApiResource,
} from "./coingecko.ts";

const SOLANA = "solana";
const DEFAULT_UNIVERSE_LIMIT = 5;
const MAX_UNIVERSE_LIMIT = 25;

export interface LiveSnapshotInput {
  smallUniverse: boolean;
  universeLimit?: number;
  maxPages?: number;
}
export interface LiveSnapshotData {
  universe: UniverseToken[];
  tokens: TokenSnapshot[];
  records: WalletTokenRecord[];
  coverageGaps: string[];
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
function nonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
function tokenAddress(resource: CoinGeckoJsonApiResource): string | null {
  const attrs = resource.attributes;
  for (const key of ["address", "token_address", "base_token_address"]) {
    const value = nonEmptyString(attrs[key]);
    if (value) return value;
  }
  const relationship = resource.relationships?.base_token;
  if (relationship && typeof relationship === "object" && !Array.isArray(relationship)) {
    const data = (relationship as Record<string, unknown>).data;
    if (data && typeof data === "object" && !Array.isArray(data)) return nonEmptyString((data as Record<string, unknown>).id);
  }
  return null;
}
function poolToToken(resource: CoinGeckoJsonApiResource): (UniverseToken & TokenSnapshot & { address: string }) | null {
  const attrs = resource.attributes;
  const address = tokenAddress(resource);
  const id = nonEmptyString(resource.id);
  const symbol = nonEmptyString(attrs.symbol);
  const name = nonEmptyString(attrs.name);
  if (!address || !id || !symbol || !name) return null;
  const priceUsd = finiteNumber(attrs.base_token_price_usd) ?? finiteNumber(attrs.price_usd);
  const change = finiteNumber(attrs.price_change_percentage_24h) ?? finiteNumber((attrs.price_change_percentage as Record<string, unknown> | undefined)?.h24);
  const marketCapUsd = finiteNumber(attrs.market_cap_usd) ?? finiteNumber(attrs.market_cap);
  return { address, id, symbol, name, priceUsd, priceChange24hPercent: change, marketCapUsd };
}
function topTraderToRecord(resource: CoinGeckoJsonApiResource, token: UniverseToken, observedAt: string): WalletTokenRecord | null {
  const attrs = resource.attributes;
  const walletAddress = nonEmptyString(attrs.address) ?? nonEmptyString(attrs.wallet_address) ?? nonEmptyString(attrs.trader_address);
  const pnl = finiteNumber(attrs.realized_profit_usd) ?? finiteNumber(attrs.realized_pnl_usd) ?? finiteNumber(attrs.realized_profit);
  const won = typeof attrs.won === "boolean" ? attrs.won : null;
  const timestamp = nonEmptyString(attrs.observed_at) ?? nonEmptyString(attrs.last_trade_at) ?? observedAt;
  if (!walletAddress || pnl === null || won === null || !Number.isFinite(Date.parse(timestamp))) return null;
  return { walletAddress, tokenId: token.id, realizedPnlUsd: pnl, won, observedAt: new Date(timestamp).toISOString() };
}

export async function buildLiveSolanaSnapshot(input: LiveSnapshotInput, config: CoinGeckoConfig): Promise<LiveSnapshotData> {
  const limit = Math.min(input.universeLimit ?? DEFAULT_UNIVERSE_LIMIT, MAX_UNIVERSE_LIMIT);
  if (!Number.isInteger(limit) || limit < 1) throw new Error("Live universe limit must be a positive integer.");
  const gaps: string[] = [];
  const pools = await fetchSolanaPoolMegafilter({ networks: [SOLANA], page: 1, sort: "h24_volume_usd_desc" }, config);
  const candidates = pools.data.map(poolToToken).filter((token): token is NonNullable<ReturnType<typeof poolToToken>> => token !== null);
  if (candidates.length === 0) gaps.push("solana-universe: no pools had validated token address, id, symbol, and name fields");
  const universe = buildUniverse(candidates, { smallUniverse: input.smallUniverse, smallUniverseLimit: limit, limit });
  const tokenById = new Map(candidates.map((token) => [token.id, token]));
  const tokens: TokenSnapshot[] = universe.map(({ id }) => tokenById.get(id)).filter((token): token is NonNullable<typeof token> => token !== null).map((token) => ({ id: token.id, symbol: token.symbol, name: token.name, priceUsd: token.priceUsd, priceChange24hPercent: token.priceChange24hPercent, marketCapUsd: token.marketCapUsd }));
  const records: WalletTokenRecord[] = [];
  for (const token of universe) {
    const candidate = tokenById.get(token.id);
    if (!candidate) { gaps.push(`${token.id}: token metadata missing`); continue; }
    const response = await fetchTokenTopTraders(SOLANA, candidate.address, config);
    const mapped = response.data.map((row) => topTraderToRecord(row, token, new Date().toISOString())).filter((row): row is WalletTokenRecord => row !== null);
    if (mapped.length === 0) gaps.push(`${token.id}: no top-trader rows had validated wallet, realized PnL, won, and timestamp fields`);
    records.push(...mapped);
  }
  return { universe, tokens, records, coverageGaps: gaps };
}

export function liveConfigWithBudget(config: Omit<CoinGeckoConfig, "budget">): CoinGeckoConfig {
  return { ...config, budget: createCoinGeckoRefreshBudget() };
}
