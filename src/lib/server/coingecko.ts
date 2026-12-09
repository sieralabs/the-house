import type { CoinGeckoSimplePriceResponse } from "@/lib/contracts";

const DEFAULT_BASE_URL = "https://pro-api.coingecko.com/api/v3";
const DEFAULT_TIMEOUT_MS = 10_000;

export interface CoinGeckoConfig {
  apiKey: string;
  baseUrl: string;
  timeoutMs: number;
}

export function getCoinGeckoConfig(
  env: NodeJS.ProcessEnv = process.env,
): CoinGeckoConfig {
  const apiKey = env.COINGECKO_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("COINGECKO_API_KEY is required for live CoinGecko access.");
  }

  const timeoutValue = Number(env.COINGECKO_TIMEOUT_MS);
  const timeoutMs = Number.isFinite(timeoutValue) && timeoutValue > 0
    ? timeoutValue
    : DEFAULT_TIMEOUT_MS;

  return {
    apiKey,
    baseUrl: env.COINGECKO_BASE_URL?.trim() || DEFAULT_BASE_URL,
    timeoutMs,
  };
}

/**
 * Live access is opt-in: callers must invoke this function explicitly.
 * Pages and builds use the checked-in snapshot and never call this client.
 */
export async function fetchCoinGeckoSimplePrice(
  coinIds: string[],
  config: CoinGeckoConfig = getCoinGeckoConfig(),
): Promise<CoinGeckoSimplePriceResponse> {
  if (coinIds.length === 0) {
    return {};
  }

  const baseUrl = config.baseUrl.endsWith("/")
    ? config.baseUrl
    : `${config.baseUrl}/`;
  const url = new URL("simple/price", baseUrl);
  if (url.protocol !== "https:") {
    throw new Error("CoinGecko base URL must use HTTPS.");
  }
  url.searchParams.set("ids", coinIds.join(","));
  url.searchParams.set("vs_currencies", "usd");
  url.searchParams.set("include_24hr_change", "true");
  url.searchParams.set("include_market_cap", "true");

  const response = await fetch(url, {
    headers: { "x-cg-pro-api-key": config.apiKey },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(config.timeoutMs),
  });

  if (!response.ok) {
    throw new Error(`CoinGecko request failed with status ${response.status}.`);
  }

  return (await response.json()) as CoinGeckoSimplePriceResponse;
}
