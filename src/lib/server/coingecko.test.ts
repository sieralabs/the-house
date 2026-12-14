import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CoinGeckoRefreshBudget,
  createCoinGeckoRefreshBudget,
  fetchNetworkTokensMulti,
  fetchSolanaPoolMegafilter,
  fetchTokenOhlcv,
  fetchTokenTopTraders,
  fetchWalletPnl,
  fetchWalletTrades,
  getCoinGeckoConfig,
} from "@/lib/server/coingecko";

const config = (budget = createCoinGeckoRefreshBudget()) => ({ apiKey: "test-key", baseUrl: "https://example.test/api/v3", timeoutMs: 100, maxConcurrency: 8, maxPages: 2, budget });
const response = (data: unknown = [{ id: "1", type: "pool", attributes: {} }], status = 200, headers?: Headers) => new Response(JSON.stringify({ data }), { status, headers: headers ?? { "content-type": "application/json" } });

afterEach(() => vi.restoreAllMocks());

describe("CoinGecko Onchain client", () => {
  it("constructs typed top-trader requests with server-only auth", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(response());
    await fetchTokenTopTraders("solana", "So11111111111111111111111111111111111111112", config());
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://example.test/api/v3/onchain/networks/solana/tokens/So11111111111111111111111111111111111111112/top_traders?traders=max&sort=realized_pnl_usd_desc&include_address_label=true");
    expect((init as RequestInit).headers).toEqual({ "x-cg-pro-api-key": "test-key" });
  });

  it("constructs megafilter parameters and falls back to network pools", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(response({}, 404))
      .mockResolvedValueOnce(response({}, 404))
      .mockResolvedValueOnce(response());
    const result = await fetchSolanaPoolMegafilter({ networks: ["solana", "solana-beta"], page: 2, minLiquidity: 1000, minVolume24h: 2000 }, config());
    expect(result.data).toHaveLength(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain("/pools/megafilter?networks=solana%2Csolana-beta&page=2");
    expect(String(fetchMock.mock.calls[0][0])).toContain("reserve_usd_min=1000");
    expect(String(fetchMock.mock.calls[1][0])).toContain("/networks/solana/pools");
    expect(String(fetchMock.mock.calls[2][0])).toContain("/networks/solana-beta/pools");
  });

  it("falls back when the megafilter returns an empty page", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(response([], 200))
      .mockResolvedValueOnce(response());
    const result = await fetchSolanaPoolMegafilter({ networks: ["solana"], page: 1 }, config());
    expect(result.data).toHaveLength(1);
    expect(String(fetchMock.mock.calls[1][0])).toContain("/networks/solana/pools");
  });

  it("tries later networks after an empty fallback page", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(response({}, 404))
      .mockResolvedValueOnce(response([], 200))
      .mockResolvedValueOnce(response());
    const result = await fetchSolanaPoolMegafilter({ networks: ["solana", "solana-beta"], page: 1 }, config());
    expect(result.data).toHaveLength(1);
    expect(String(fetchMock.mock.calls[2][0])).toContain("/networks/solana-beta/pools");
  });

  it("does not hide a later fallback error behind an empty response", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(response({}, 404))
      .mockResolvedValueOnce(response([], 200))
      .mockResolvedValueOnce(response({}, 500))
      .mockResolvedValueOnce(response({}, 500))
      .mockResolvedValueOnce(response({}, 500));
    await expect(fetchSolanaPoolMegafilter({ networks: ["solana", "solana-beta"], page: 1 }, config())).rejects.toThrow(/failed|redacted|CoinGecko/i);
  });

  it("counts retries against a refresh budget and stays below 5000", async () => {
    const budget = new CoinGeckoRefreshBudget(3);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(response({}, 429));
    await expect(fetchTokenOhlcv("solana", "token", "day", config(budget))).rejects.toThrow(/rate limit|budget/i);
    expect(budget.used).toBe(3);
    expect(budget.used).toBeLessThan(5000);
  });

  it("constructs holders chart requests without exposing credentials", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(response());
    const { fetchHoldersChart } = await import("@/lib/server/coingecko");
    await fetchHoldersChart("solana", "So11111111111111111111111111111111111111112", config());
    expect(String(fetchMock.mock.calls[0][0])).toContain("/holders_chart");
    expect((fetchMock.mock.calls[0][1] as RequestInit).headers).toEqual({ "x-cg-pro-api-key": "test-key" });
  });

  it("uses the documented wallet PnL and trade paths", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async () => response());
    const address = "11111111111111111111111111111111";
    await fetchWalletPnl("solana", address, config());
    await fetchWalletTrades("solana", address, config());
    expect(String(fetchMock.mock.calls[0][0])).toContain(`/onchain/wallets/${address}/pnl?networks=solana`);
    expect(String(fetchMock.mock.calls[1][0])).toContain(`/onchain/networks/solana/wallets/${address}/trades`);
  });

  it("rejects malformed on-chain response data", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(response([{ id: "1", type: "pool" }]));
    await expect(fetchTokenTopTraders("solana", "token", config())).rejects.toThrow(/resource fields|invalid/i);
  });

  it("rejects a public API key and a budget at the hard limit", () => {
    expect(() => getCoinGeckoConfig({ NODE_ENV: "test", COINGECKO_API_KEY: "secret", NEXT_PUBLIC_COINGECKO_API_KEY: "bad" })).toThrow(/Public/);
    expect(() => new CoinGeckoRefreshBudget(5000)).toThrow(/below/);
  });

  it("uses the full safe page ceiling when pagination is not configured", () => {
    expect(getCoinGeckoConfig({ NODE_ENV: "test", COINGECKO_API_KEY: "secret" }).maxPages).toBe(20);
    expect(getCoinGeckoConfig({ NODE_ENV: "test", COINGECKO_API_KEY: "secret", COINGECKO_MAX_PAGES: "3" }).maxPages).toBe(3);
  });

  it("constructs batched tokens/multi requests and validates batch bounds", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(response([]));
    await fetchNetworkTokensMulti("solana", ["Mint111", "Mint222"], config());
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      "https://example.test/api/v3/onchain/networks/solana/tokens/multi/Mint111,Mint222",
    );
    await expect(fetchNetworkTokensMulti("solana", [], config())).rejects.toThrow(/1 to 30/);
    await expect(
      fetchNetworkTokensMulti("solana", Array.from({ length: 31 }, (_, i) => `Mint${i}`), config()),
    ).rejects.toThrow(/1 to 30/);
  });
});
