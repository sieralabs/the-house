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
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "") { const parsed = Number(value); return Number.isFinite(parsed) ? parsed : null; }
  return null;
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
function poolToToken(resource: CoinGeckoJsonApiResource, included: CoinGeckoJsonApiResource[] = []): (UniverseToken & TokenSnapshot & { address: string }) | null {
  const attrs = resource.attributes;
  const relationship = resource.relationships?.base_token;
  const relationshipData = relationship && typeof relationship === "object" && !Array.isArray(relationship) ? (relationship as Record<string, unknown>).data : null;
  const relatedId = relationshipData && typeof relationshipData === "object" && !Array.isArray(relationshipData) ? nonEmptyString((relationshipData as Record<string, unknown>).id) : null;
  const related = relatedId ? included.find((item) => item.id === relatedId) : undefined;
  const address = related ? tokenAddress(related) ?? tokenAddress(resource) : tokenAddress(resource);
  // The pool id identifies the pool, not the token. Use the base-token id so
  // the same token across pools maps to one universe entry.
  const id = nonEmptyString(relatedId)?.toLowerCase() ?? nonEmptyString(resource.id)?.toLowerCase();
  // Pools carry no `symbol`; the base token (in `included`) carries symbol/name.
  const tokenAttrs = related?.attributes ?? {};
  const symbol = nonEmptyString(tokenAttrs.symbol) ?? nonEmptyString(attrs.symbol);
  const name = nonEmptyString(tokenAttrs.name) ?? nonEmptyString(attrs.name);
  if (!address || !id || !symbol || !name) return null;
  const priceUsd = finiteNumber(attrs.base_token_price_usd) ?? finiteNumber(attrs.price_usd);
  const change = finiteNumber(attrs.price_change_percentage_24h) ?? finiteNumber((attrs.price_change_percentage as Record<string, unknown> | undefined)?.h24);
  const marketCapUsd = finiteNumber(attrs.market_cap_usd) ?? finiteNumber(attrs.market_cap);
  return { address, id, symbol, name, mint: address, priceUsd, priceChange24hPercent: change, marketCapUsd };
}
function topTraderToRecord(resource: CoinGeckoJsonApiResource, token: UniverseToken, observedAt: string): WalletTokenRecord | null {
  const attrs = resource.attributes;
  const walletAddress = nonEmptyString(attrs.address) ?? nonEmptyString(attrs.wallet_address) ?? nonEmptyString(attrs.trader_address);
  const pnl = finiteNumber(attrs.realized_profit_usd) ?? finiteNumber(attrs.realized_pnl_usd) ?? finiteNumber(attrs.realized_profit) ?? finiteNumber(attrs.profit_usd) ?? finiteNumber(attrs.pnl_usd);
  // CoinGecko top_traders has no `won` flag; derive it: a trader won when realized PnL is positive.
  const won = typeof attrs.won === "boolean" ? attrs.won : (pnl !== null && pnl > 0);
  const timestamp = nonEmptyString(attrs.observed_at) ?? nonEmptyString(attrs.last_trade_at) ?? observedAt;
  if (!walletAddress || pnl === null || won === null || !Number.isFinite(Date.parse(timestamp))) return null;
  return { walletAddress, tokenId: token.id, realizedPnlUsd: pnl, won, observedAt: new Date(timestamp).toISOString() };
}

function topTraderRows(response: { data: CoinGeckoJsonApiResource[] | CoinGeckoJsonApiResource }): CoinGeckoJsonApiResource[] {
  if (Array.isArray(response.data)) return response.data;
  const traders = response.data.attributes.traders;
  if (!Array.isArray(traders)) return [];
  return traders.filter((item): item is CoinGeckoJsonApiResource => typeof item === "object" && item !== null && !Array.isArray(item)).map((item) => ({ id: String(item.id ?? item.attributes?.address ?? "trader"), type: "top_trader", attributes: (item.attributes && typeof item.attributes === "object" && !Array.isArray(item.attributes) ? item.attributes : item) as Record<string, unknown> }));
}

export async function buildLiveSolanaSnapshot(input: LiveSnapshotInput, config: CoinGeckoConfig): Promise<LiveSnapshotData> {
  const limit = Math.min(input.universeLimit ?? DEFAULT_UNIVERSE_LIMIT, MAX_UNIVERSE_LIMIT);
  if (!Number.isInteger(limit) || limit < 1) throw new Error("Live universe limit must be a positive integer.");
  const gaps: string[] = [];
  // `include=base_token` is required: without it the response has no `included`
  // tokens, so poolToToken cannot resolve symbol/name for any pool.
  const pools = await fetchSolanaPoolMegafilter({ networks: [SOLANA], page: 1, sort: "h24_volume_usd_desc", include: "base_token" }, config);
  const poolRows = Array.isArray(pools.data) ? pools.data : [];
  const included = pools.included ?? [];
  const candidates = poolRows.map((pool) => poolToToken(pool, included)).filter((token): token is NonNullable<ReturnType<typeof poolToToken>> => token !== null);
  if (candidates.length === 0) gaps.push("solana-universe: no pools had validated token address, id, symbol, and name fields");
  const universe = buildUniverse(candidates, { smallUniverse: input.smallUniverse, smallUniverseLimit: limit, limit });
  const tokenById = new Map(candidates.map((token) => [token.id, token]));
  const tokens: TokenSnapshot[] = universe.map(({ id }) => tokenById.get(id)).filter((token): token is NonNullable<typeof token> => token !== null).map((token) => ({ id: token.id, symbol: token.symbol, name: token.name, mint: token.mint, priceUsd: token.priceUsd, priceChange24hPercent: token.priceChange24hPercent, marketCapUsd: token.marketCapUsd }));
  const records: WalletTokenRecord[] = [];
  for (const token of universe) {
    const candidate = tokenById.get(token.id);
    if (!candidate) { gaps.push(`${token.id}: token metadata missing`); continue; }
    let response;
    try {
      response = await fetchTokenTopTraders(SOLANA, candidate.address, config);
    } catch (error) {
      // One token failing (e.g. 404 no top traders) must not kill the whole snapshot.
      gaps.push(`${token.id}: top-trader fetch failed (${error instanceof Error ? error.message : "unknown"})`);
      continue;
    }
    const mapped = topTraderRows(response).map((row) => topTraderToRecord(row, token, new Date().toISOString())).filter((row): row is WalletTokenRecord => row !== null);
    if (mapped.length === 0) gaps.push(`${token.id}: no top-trader rows had validated wallet, realized PnL, won, and timestamp fields`);
    records.push(...mapped);
  }
  return { universe, tokens, records, coverageGaps: gaps };
}

export function liveConfigWithBudget(config: Omit<CoinGeckoConfig, "budget">): CoinGeckoConfig {
  return { ...config, budget: createCoinGeckoRefreshBudget() };
}
