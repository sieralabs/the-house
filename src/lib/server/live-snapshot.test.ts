import { afterEach, describe, expect, it, vi } from "vitest";
import { buildLiveSolanaSnapshot, collectSnapshotTokenLogos } from "@/lib/server/live-snapshot";
import { createCoinGeckoRefreshBudget } from "@/lib/server/coingecko";

const config = {
  apiKey: "test-key",
  baseUrl: "https://example.test/api/v3",
  timeoutMs: 100,
  maxConcurrency: 8,
  maxPages: 1,
  budget: createCoinGeckoRefreshBudget(999),
};
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

afterEach(() => vi.restoreAllMocks());

describe("live snapshot builder", () => {
  it("maps only validated pool and top-trader fixture attributes", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(json({ data: [{ id: "pool-1", type: "pool", attributes: { address: "Token111", symbol: "AAA", name: "Alpha", base_token_price_usd: 1.25, price_change_percentage_24h: 2, market_cap_usd: 1000 } }] }))
      .mockResolvedValueOnce(json({ data: [{ id: "trader-1", type: "top_trader", attributes: { address: "Wallet111", realized_profit_usd: 42, won: true, observed_at: "2026-01-01T00:00:00Z", ignored: "not mapped" } }, { id: "bad", type: "top_trader", attributes: { address: "Wallet222", realized_profit_usd: "42", won: true } }] }));
    const result = await buildLiveSolanaSnapshot({ smallUniverse: true, universeLimit: 1 }, config);
    expect(result.universe.map((token) => token.id)).toEqual(["pool-1"]);
    expect(result.tokens[0]).toMatchObject({ id: "pool-1", mint: "Token111", symbol: "AAA", priceUsd: 1.25 });
    expect(result.records).toHaveLength(2);
    expect(result.records[0]).toMatchObject({ walletAddress: "Wallet111", tokenId: "pool-1", realizedPnlUsd: 42, won: true, observedAt: "2026-01-01T00:00:00.000Z" });
    expect(result.records[1]).toMatchObject({ walletAddress: "Wallet222", realizedPnlUsd: 42 });
    expect(result.coverageGaps).toEqual([]);
    expect(result.coverage).toMatchObject({ targetUniverse: 1, candidateCount: 1, validatedTokenCount: 1, pagesFetched: 1, complete: true, gaps: [] });
    expect(result.analysisWindow).toBe("30 days");
  });

  it("reports a coverage gap instead of fabricating malformed trader rows", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(json({ data: [{ id: "pool-1", type: "pool", attributes: { address: "Token111", symbol: "AAA", name: "Alpha" } }] }))
      .mockResolvedValueOnce(json({ data: [{ id: "bad", type: "top_trader", attributes: { address: "Wallet111", realized_profit_usd: "unknown", won: true } }] }));
    const result = await buildLiveSolanaSnapshot({ smallUniverse: true, universeLimit: 1 }, config);
    expect(result.records).toEqual([]);
    expect(result.coverageGaps).toContain("pool-1: no top-trader rows passed wallet, realized-PnL, activity, and timestamp validation");
  });

  it("stops at an empty later pool page and reports partial coverage", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(json({ data: [{ id: "pool-1", type: "pool", attributes: { address: "Token111", symbol: "AAA", name: "Alpha" } }] }))
      .mockResolvedValueOnce(json({ data: [] }))
      .mockResolvedValueOnce(json({ data: [] }));
    const result = await buildLiveSolanaSnapshot({ smallUniverse: false, universeLimit: 300 }, { ...config, maxPages: 20 });
    expect(result.coverage).toMatchObject({ pagesFetched: 2, pageLimit: 20, complete: false });
    expect(result.coverageGaps).toContain("solana-universe: only 1 validated tokens found after 2 page(s); target was 300");
  });

  it("skips malformed candidate IDs and continues discovery", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(json({ data: [{ id: "bad/id", type: "pool", attributes: { address: "TokenBad", symbol: "BAD", name: "Bad" } }] }))
      .mockResolvedValueOnce(json({ data: [{ id: "pool-good", type: "pool", attributes: { address: "TokenGood", symbol: "GOOD", name: "Good" } }] }))
      .mockResolvedValueOnce(json({ data: [] }));
    const result = await buildLiveSolanaSnapshot({ smallUniverse: false, universeLimit: 1 }, { ...config, maxPages: 2 });
    expect(result.universe.map((token) => token.id)).toEqual(["pool-good"]);
    expect(result.coverageGaps).toContain("bad/id: invalid token id rejected from universe");
  });

  it("rejects an empty validated universe with a specific error", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(json({ data: [{ id: "bad", type: "pool", attributes: { symbol: "", name: "" } }] }));
    await expect(buildLiveSolanaSnapshot({ smallUniverse: false, universeLimit: 300 }, config)).rejects.toThrow(/universe is empty after validation/i);
  });

  it("accepts numeric strings and object-shaped top traders while preserving mint case", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(json({ data: [{ id: "POOL-X", type: "pool", attributes: { base_token_price_usd: "1.25", price_change_percentage_24h: "2", market_cap_usd: "1000" }, relationships: { base_token: { data: { id: "token-x" } } } }], included: [{ id: "token-x", type: "token", attributes: { address: "MintCase", symbol: "AAA", name: "Alpha" } }] }))
      .mockResolvedValueOnce(json({ data: { id: "traders", type: "top_traders", attributes: { traders: [{ address: "WalletCase", realized_profit_usd: "42" }] } } }));
    const result = await buildLiveSolanaSnapshot({ smallUniverse: true, universeLimit: 1 }, config);
    expect(result.tokens[0]).toMatchObject({ id: "token-x", mint: "MintCase", priceUsd: 1.25 });
    expect(result.records[0]).toMatchObject({ walletAddress: "WalletCase", realizedPnlUsd: 42, tokenId: "token-x" });
  });


  it("collects trader evidence before optional enrichment within the configured concurrency", async () => {
    const urls: string[] = [];
    let active = 0;
    let maxActive = 0;
    const bodyFor = (url: string): unknown => {
      if (url.includes("/pools/megafilter")) return { data: [
        { id: "pool-a", type: "pool", attributes: { address: "TokenA", symbol: "AAA", name: "Alpha" } },
        { id: "pool-b", type: "pool", attributes: { address: "TokenB", symbol: "BBB", name: "Beta" } },
      ] };
      if (url.includes("top_traders")) return { data: { id: "traders", type: "top_traders", attributes: { traders: url.includes("TokenA") ? [{ address: "WalletA", realized_profit_usd: 42, won: true, observed_at: "2026-01-01T00:00:00Z" }] : [] } } };
      return { data: { id: "empty", type: "empty", attributes: {} } };
    };
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      urls.push(url);
      active += 1;
      maxActive = Math.max(maxActive, active);
      return new Promise<Response>((resolve) => setTimeout(() => {
        active -= 1;
        resolve(json(bodyFor(url)));
      }, 0));
    });
    const result = await buildLiveSolanaSnapshot({ smallUniverse: false, universeLimit: 2, enrichTokens: true, enrichWallets: true }, { ...config, maxConcurrency: 2, budget: createCoinGeckoRefreshBudget(999) });
    expect(result.universe).toHaveLength(2);
    const traderIndexes = urls.flatMap((url, index) => url.includes("top_traders") ? [index] : []);
    const firstEnrichmentIndex = urls.findIndex((url) => /holders_chart|top_holders|ohlcv/.test(url));
    expect(traderIndexes).toHaveLength(2);
    expect(firstEnrichmentIndex).toBeGreaterThan(-1);
    expect(Math.max(...traderIndexes)).toBeLessThan(firstEnrichmentIndex);
    const walletIndexes = urls.flatMap((url, index) => url.includes("/wallets/") ? [index] : []);
    expect(walletIndexes).toHaveLength(2);
    expect(Math.max(...walletIndexes)).toBeLessThan(firstEnrichmentIndex);
    expect(maxActive).toBeLessThanOrEqual(2);
  });

  it("records partial coverage when enrichment rows are rejected", async () => {
    const bodyFor = (url: string): unknown => {
      if (url.includes("/pools/megafilter")) return { data: [{ id: "pool-a", type: "pool", attributes: { address: "TokenA", symbol: "AAA", name: "Alpha" } }] };
      if (url.includes("top_traders")) return { data: { id: "traders", type: "top_traders", attributes: { traders: [] } } };
      if (url.includes("ohlcv")) return { data: { id: "ohlcv", type: "ohlcv", attributes: { ohlcv_list: [[1779926400, 82, 84, 79, 80, 31314919], [Number.MAX_SAFE_INTEGER, 82, 84, 79, 80, 31314919]] } } };
      if (url.includes("holders_chart")) return { data: { id: "holders", type: "holders", attributes: { token_holders_list: [["2026-04-28T00:00:00.000Z", 42], ["2026-04-28T00:00:00.000Z", -1]] } } };
      if (url.includes("top_holders")) return { data: { id: "top-holders", type: "top_holders", attributes: { holders: [{ address: "HolderA", percentage: 20 }, { address: "HolderNull", percentage: null }, {}, { address: "HolderB", percentage: -1 }] } } };
      return { data: { id: "empty", type: "empty", attributes: {} } };
    };
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => Promise.resolve(json(bodyFor(String(input)))));
    const result = await buildLiveSolanaSnapshot({ smallUniverse: true, universeLimit: 1, enrichTokens: true }, config);
    expect(result.tokens[0].ohlcv).toHaveLength(1);
    expect(result.tokens[0].holders).toEqual([{ time: "2026-04-28T00:00:00.000Z", count: 42 }]);
    expect(result.tokens[0].topHolders).toEqual([{ address: "HolderA", sharePercent: 20 }, { address: "HolderNull", sharePercent: null }]);
    expect(result.coverageGaps).toContain("pool-a: OHLCV response contained 1 invalid candle(s); partial history retained");
    expect(result.coverageGaps).toContain("pool-a: holders chart response contained 1 invalid point(s); partial history retained");
    expect(result.coverageGaps).toContain("pool-a: top-holder response contained 2 invalid row(s); partial snapshot retained");
  });

  it("deduplicates pool rows by mint while keeping distinct mints separate", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(json({ data: [
        { id: "pool-a", type: "pool", attributes: { address: "MintSame", symbol: "AAA", name: "Alpha" } },
        { id: "pool-b", type: "pool", attributes: { address: "mintsame", symbol: "AAA", name: "Alpha" } },
        { id: "pool-c", type: "pool", attributes: { address: "MintOther", symbol: "AAA", name: "Alpha" } },
      ] }))
      .mockResolvedValueOnce(json({ data: [] }))
      .mockResolvedValueOnce(json({ data: [] }));
    const result = await buildLiveSolanaSnapshot({ smallUniverse: false, universeLimit: 2 }, config);
    expect(result.universe).toHaveLength(2);
    expect(new Set(result.tokens.map((token) => token.mint?.toLowerCase())).size).toBe(2);
  });

  it("extracts usable included token logos passively and resolves missing logos via multi/Helius MIME checks", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(json({
        data: [{ id: "POOL-1", type: "pool", attributes: { base_token_price_usd: "1.25" }, relationships: { base_token: { data: { id: "tok-1" } } } }],
        included: [
          { id: "tok-malformed", type: "token", attributes: null },
          { id: "tok-1", type: "token", attributes: { address: "MintInc", symbol: "INC", name: "Included", image_url: "https://cdn.example/inc.png" } },
        ],
      }))
      .mockResolvedValueOnce(json({ data: { id: "traders", type: "top_traders", attributes: { traders: [] } } }));
    const built = await buildLiveSolanaSnapshot({ smallUniverse: true, universeLimit: 1 }, config);
    expect(built.tokenLogos).toEqual({ MintInc: "https://cdn.example/inc.png" });

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(json({
        data: [
          { id: "t-cg", type: "token", attributes: { address: "MintCg", image_url: "https://coin-images.coingecko.com/cg.png" } },
          { id: "t-miss", type: "token", attributes: { address: "MintMiss", image_url: "https://assets.coingecko.com/missing.png" } },
        ],
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        result: [
          { id: "MintMiss", content: { files: [{ mime: "text/html", uri: "https://x.com/bad" }, { mime: "image/webp", cdn_uri: "https://cdn.helius.test/miss.webp" }] } },
          { id: "MintUriFallback", content: { files: [{ mime: "image/png", cdn_uri: "", uri: "https://fallback.helius.test/uri.png" }] } },
        ],
      }), { status: 200, headers: { "content-type": "application/json" } }));

    const resolved = await collectSnapshotTokenLogos(
      ["MintInc", "MintCg", "MintMiss", "MintUriFallback"],
      built.tokenLogos,
      config,
      { NODE_ENV: "test", HELIUS_API_KEY: "helius-secret" },
    );
    expect(resolved).toEqual({
      MintInc: "https://cdn.example/inc.png",
      MintCg: "https://coin-images.coingecko.com/cg.png",
      MintMiss: "https://cdn.helius.test/miss.webp",
      MintUriFallback: "https://fallback.helius.test/uri.png",
    });
  });

});
