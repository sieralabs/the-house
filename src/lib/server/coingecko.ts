import type { CoinGeckoSimplePriceResponse } from "../contracts.ts";
import { parseCoinGeckoSimplePriceResponse } from "../contracts.ts";
import { HARD_CALL_BUDGET, MAX_CONCURRENCY, MAX_REQUESTS_PER_PAGE, MAX_RETRIES } from "../pipeline/index.ts";

const DEFAULT_BASE_URL = "https://pro-api.coingecko.com/api/v3";
const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_PAGES = 20;
const ONCHAIN_ROOT = "/api/v3/onchain";
const ALLOWED_PATHS = new Set(["/api/v3/simple/price", "/api/v3/coins/markets"]);
const MAX_RETRY_AFTER_MS = 5_000;

export interface CoinGeckoConfig { apiKey: string; baseUrl: string; timeoutMs: number; maxConcurrency: number; maxPages: number; budget?: CoinGeckoRefreshBudget; }
export interface CoinGeckoJsonApiResource<TAttributes = Record<string, unknown>> { id: string; type: string; attributes: TAttributes; relationships?: Record<string, unknown>; }
export interface CoinGeckoOnchainResponse<TAttributes = Record<string, unknown>> { data: CoinGeckoJsonApiResource<TAttributes>[] | CoinGeckoJsonApiResource<TAttributes>; included?: CoinGeckoJsonApiResource[]; meta?: Record<string, unknown>; links?: Record<string, unknown>; }
export type CoinGeckoPool = CoinGeckoJsonApiResource;
export type CoinGeckoTopTrader = CoinGeckoJsonApiResource;
export type CoinGeckoWalletPnl = CoinGeckoJsonApiResource;
export type CoinGeckoWalletTrade = CoinGeckoJsonApiResource;
export type CoinGeckoHolderChartPoint = CoinGeckoJsonApiResource;
export type CoinGeckoTopHolder = CoinGeckoJsonApiResource;
export type CoinGeckoOhlcvCandle = CoinGeckoJsonApiResource;

export interface SolanaPoolMegafilterOptions { networks?: string[]; page?: number; duration?: string; sort?: string; minLiquidity?: number; minVolume24h?: number; include?: string; }
export interface HolderChartOptions { timeframe?: string; }
export interface TokenOhlcvOptions { aggregate?: number; limit?: number; currency?: "usd" | "token"; }

export class CoinGeckoRefreshBudget {
  readonly limit: number;
  private usedCalls = 0;
  constructor(limit = HARD_CALL_BUDGET - 1) { if (!Number.isInteger(limit) || limit < 1 || limit >= HARD_CALL_BUDGET) throw new Error(`Refresh call budget must be an integer below ${HARD_CALL_BUDGET}.`); this.limit = limit; }
  reserve(count = 1): void { if (!Number.isInteger(count) || count < 1 || this.usedCalls + count > this.limit) throw new Error(`CoinGecko refresh call budget exceeded (${this.limit}).`); this.usedCalls += count; }
  get used(): number { return this.usedCalls; }
  get remaining(): number { return this.limit - this.usedCalls; }
}
export function createCoinGeckoRefreshBudget(limit = HARD_CALL_BUDGET - 1): CoinGeckoRefreshBudget { return new CoinGeckoRefreshBudget(limit); }

export function getCoinGeckoConfig(env: NodeJS.ProcessEnv = process.env): CoinGeckoConfig {
  const apiKey = env.COINGECKO_API_KEY?.trim();
  if (!apiKey) throw new Error("COINGECKO_API_KEY is required for live CoinGecko access.");
  if (env.NEXT_PUBLIC_COINGECKO_API_KEY) throw new Error("Public CoinGecko API keys are not supported.");
  const timeout = Number(env.COINGECKO_TIMEOUT_MS); const maxPages = Number(env.COINGECKO_MAX_PAGES);
  return { apiKey, baseUrl: env.COINGECKO_BASE_URL?.trim() || DEFAULT_BASE_URL, timeoutMs: Number.isFinite(timeout) && timeout > 0 ? Math.min(timeout, 30_000) : DEFAULT_TIMEOUT_MS, maxConcurrency: MAX_CONCURRENCY, maxPages: Number.isInteger(maxPages) && maxPages > 0 ? Math.min(maxPages, 20) : DEFAULT_MAX_PAGES };
}

class CoinGeckoHttpError extends Error {
  readonly status: number;
  readonly retryAfterMs: number;
  constructor(status: number, retryAfterMs = 0) { super(`CoinGecko status ${status}`); this.status = status; this.retryAfterMs = retryAfterMs; }
}
function safeUrl(path: string, baseUrl: string): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && !(base.protocol === "http:" && base.hostname === "localhost")) throw new Error("CoinGecko base URL must use HTTPS.");
  const url = new URL(path, base);
  if (url.origin !== base.origin || (!ALLOWED_PATHS.has(url.pathname) && url.pathname !== ONCHAIN_ROOT && !url.pathname.startsWith(`${ONCHAIN_ROOT}/`))) throw new Error("CoinGecko path is not allowlisted.");
  return url;
}
function pathPart(value: string, label: string): string { const trimmed = value.trim(); if (!trimmed || trimmed === "." || trimmed === ".." || /[/?#\\]/.test(trimmed)) throw new Error(`CoinGecko ${label} is invalid.`); return encodeURIComponent(trimmed); }
function parseRetryAfter(value: string | null): number { if (!value) return 0; const seconds = Number(value); if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1_000, MAX_RETRY_AFTER_MS); const date = Date.parse(value); return Number.isFinite(date) ? Math.max(0, Math.min(date - Date.now(), MAX_RETRY_AFTER_MS)) : 0; }
function validateOnchainResponse(value: unknown, allowEmpty = false): CoinGeckoOnchainResponse { if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error("CoinGecko Onchain response shape was invalid."); const root = value as Record<string, unknown>; const resources = Array.isArray(root.data) ? root.data : [root.data]; if (!root.data || typeof root.data !== "object" || !allowEmpty && Array.isArray(root.data) && resources.length === 0) throw new Error("CoinGecko Onchain response data was invalid."); for (const resource of resources) { if (typeof resource !== "object" || resource === null || Array.isArray(resource)) throw new Error("CoinGecko Onchain resource was invalid."); const row = resource as Record<string, unknown>; if (typeof row.id !== "string" || !row.id || typeof row.type !== "string" || !row.type || typeof row.attributes !== "object" || row.attributes === null || Array.isArray(row.attributes)) throw new Error("CoinGecko Onchain resource fields were invalid."); } return value as CoinGeckoOnchainResponse; }
function requestBudget(config: CoinGeckoConfig): CoinGeckoRefreshBudget { return config.budget ?? new CoinGeckoRefreshBudget(); }

async function request(path: string, params: Record<string, string>, config: CoinGeckoConfig): Promise<unknown> {
  const url = safeUrl(path, config.baseUrl); for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const budget = requestBudget(config); let lastError: unknown;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    budget.reserve();
    try {
      const response = await fetch(url, { headers: { "x-cg-pro-api-key": config.apiKey }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(config.timeoutMs) });
      if (response.ok) return await response.json();
      const error = new CoinGeckoHttpError(response.status, parseRetryAfter(response.headers.get("retry-after")));
      if (response.status !== 429 && response.status < 500) throw error;
      lastError = error; if (attempt < MAX_RETRIES && error.retryAfterMs > 0) await new Promise((resolve) => setTimeout(resolve, error.retryAfterMs));
    } catch (error) {
      if (error instanceof CoinGeckoHttpError) { lastError = error; if (error.status !== 429 && error.status < 500) throw error; } else lastError = error;
      if (attempt === MAX_RETRIES) break;
    }
  }
  if (lastError instanceof CoinGeckoHttpError && lastError.status === 429) throw new Error("CoinGecko rate limit exceeded after retries.");
  throw new Error("CoinGecko request failed; credentials and response details were redacted.");
}
function onchainParams(params: Record<string, string | number | undefined>): Record<string, string> { return Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)])); }
async function fetchOnchain<T = Record<string, unknown>>(path: string, params: Record<string, string | number | undefined>, config: CoinGeckoConfig, allowEmpty = false): Promise<CoinGeckoOnchainResponse<T>> { return validateOnchainResponse(await request(path, onchainParams(params), config), allowEmpty) as CoinGeckoOnchainResponse<T>; }
function validatePage(page: number | undefined, config: CoinGeckoConfig): void { if (page !== undefined && (!Number.isInteger(page) || page < 1 || page > config.maxPages)) throw new Error("CoinGecko page is outside the configured bound."); }

export async function fetchSolanaPoolMegafilter(options: SolanaPoolMegafilterOptions = {}, config: CoinGeckoConfig = getCoinGeckoConfig()): Promise<CoinGeckoOnchainResponse> {
  const networks = options.networks?.length ? options.networks : ["solana"];
  if (networks.length > MAX_REQUESTS_PER_PAGE || networks.some((network) => !/^[a-z0-9-]+$/.test(network))) throw new Error("CoinGecko network list is invalid."); validatePage(options.page, config);
  const params = { networks: networks.join(","), page: options.page, duration: options.duration, sort: options.sort, reserve_usd_min: options.minLiquidity, volume_24h_usd_min: options.minVolume24h, include: options.include };
  try { return await fetchOnchain(`${ONCHAIN_ROOT}/pools/megafilter`, params, config); } catch (error) {
    let lastError: unknown = error;
    let emptyFallback: CoinGeckoOnchainResponse | undefined;
    let fallbackError: unknown;
    for (const network of networks) {
      try {
        const fallback = await fetchOnchain(`${ONCHAIN_ROOT}/networks/${pathPart(network, "network")}/pools`, { page: options.page, duration: options.duration, sort: options.sort, include: options.include }, config, true);
        if (Array.isArray(fallback.data) && fallback.data.length === 0) { emptyFallback ??= fallback; continue; }
        return fallback;
      } catch (error) { fallbackError = error; lastError = error; }
    }
    if (emptyFallback && !fallbackError) return emptyFallback;
    throw lastError instanceof Error ? lastError : new Error("CoinGecko pool request failed.");
  }
}
export function networkTokenPath(network: string, tokenAddress: string, suffix: string): string { return `${ONCHAIN_ROOT}/networks/${pathPart(network, "network")}/tokens/${pathPart(tokenAddress, "token address")}/${suffix}`; }
export async function fetchTokenTopTraders(network: string, tokenAddress: string, config: CoinGeckoConfig = getCoinGeckoConfig()): Promise<CoinGeckoOnchainResponse> { return fetchOnchain(networkTokenPath(network, tokenAddress, "top_traders"), { traders: "max", sort: "realized_pnl_usd_desc", include_address_label: "true" }, config); }
export async function fetchWalletPnl(network: string, walletAddress: string, config: CoinGeckoConfig = getCoinGeckoConfig()): Promise<CoinGeckoOnchainResponse> { return fetchOnchain(`${ONCHAIN_ROOT}/wallets/${pathPart(walletAddress, "wallet address")}/pnl`, { networks: network }, config); }
export async function fetchWalletTrades(network: string, walletAddress: string, config: CoinGeckoConfig = getCoinGeckoConfig()): Promise<CoinGeckoOnchainResponse> { return fetchOnchain(`${ONCHAIN_ROOT}/networks/${pathPart(network, "network")}/wallets/${pathPart(walletAddress, "wallet address")}/trades`, {}, config); }
export async function fetchHoldersChart(network: string, tokenAddress: string, config: CoinGeckoConfig = getCoinGeckoConfig()): Promise<CoinGeckoOnchainResponse> { return fetchOnchain(networkTokenPath(network, tokenAddress, "holders_chart"), { days: 30 }, config); }
export async function fetchTopHolders(network: string, tokenAddress: string, config: CoinGeckoConfig = getCoinGeckoConfig()): Promise<CoinGeckoOnchainResponse> { return fetchOnchain(networkTokenPath(network, tokenAddress, "top_holders"), {}, config); }
export async function fetchTokenOhlcv(network: string, tokenAddress: string, timeframe = "day", config: CoinGeckoConfig = getCoinGeckoConfig()): Promise<CoinGeckoOnchainResponse> { if (!/^(second|minute|hour|day)$/.test(timeframe)) throw new Error("CoinGecko OHLCV timeframe is invalid."); return fetchOnchain(`${networkTokenPath(network, tokenAddress, `ohlcv/${timeframe}`)}`, {}, config); }

export async function fetchNetworkTokensMulti(
  network: string,
  tokenAddresses: string[],
  config: CoinGeckoConfig = getCoinGeckoConfig(),
): Promise<CoinGeckoOnchainResponse> {
  if (tokenAddresses.length === 0 || tokenAddresses.length > 30) {
    throw new Error("CoinGecko tokens/multi requires 1 to 30 token addresses.");
  }
  const joined = tokenAddresses.map((address) => pathPart(address, "token address")).join(",");
  return fetchOnchain(
    `${ONCHAIN_ROOT}/networks/${pathPart(network, "network")}/tokens/multi/${joined}`,
    {},
    config,
    true,
  );
}

export async function fetchCoinGeckoSimplePrice(coinIds: string[], config: CoinGeckoConfig = getCoinGeckoConfig()): Promise<CoinGeckoSimplePriceResponse> { if (coinIds.length === 0) return {}; if (coinIds.length > MAX_REQUESTS_PER_PAGE) throw new Error(`CoinGecko request exceeds page limit ${MAX_REQUESTS_PER_PAGE}.`); return parseCoinGeckoSimplePriceResponse(await request("/api/v3/simple/price", { ids: coinIds.join(","), vs_currencies: "usd", include_24hr_change: "true", include_market_cap: "true" }, config)); }
export async function fetchCoinGeckoMarkets(page: number, config: CoinGeckoConfig = getCoinGeckoConfig()): Promise<unknown[]> { validatePage(page, config); const response = await request("/api/v3/coins/markets", { vs_currency: "usd", page: String(page), per_page: String(MAX_REQUESTS_PER_PAGE), order: "market_cap_desc" }, config); if (!Array.isArray(response)) throw new Error("CoinGecko response shape was invalid."); return response; }
export { HARD_CALL_BUDGET };
