import { describe, expect, it } from "vitest";
import fixture from "@/fixtures/pipeline.json";
import { parseHouseSnapshot, parseCoinGeckoSimplePriceResponse } from "@/lib/contracts";
import { buildUniverse, callBudget, canonicalTokenId, completeness, concentrationDistribution, crossTokenRepeatWalletOverlap, deduplicateRecords, houseSnapshotFromRecords, labelledBreakdown, profitShare, rankWallets, sensitivityByOverlap, tokenOverlap, utcWindow, ingestTopTraders } from "@/lib/pipeline";
import { getCoinGeckoConfig } from "@/lib/server/coingecko";
import { parseHolders, parseOhlcv, parseTopHolders, parseTopTraderRecord } from "@/lib/server/live-snapshot";
const records = [
  { walletAddress: "A", tokenId: " SOL ", realizedPnlUsd: 100, won: true, observedAt: "2026-01-01T00:00:00Z" },
  { walletAddress: "A", tokenId: "sol", realizedPnlUsd: 100, won: true, observedAt: "2026-01-01T00:00:00Z" },
  { walletAddress: "B", tokenId: "JUP", realizedPnlUsd: 50, won: false, observedAt: "2026-01-01T00:00:00Z" },
] as const;
describe("offline pipeline", () => {
  it("validates the checked-in fixture", () => expect(parseHouseSnapshot(fixture).tokens[0].id).toBe("solana"));
  it("canonicalizes and deduplicates token records", () => expect(deduplicateRecords([...records]).length).toBe(2));
  it("uses one case-insensitive wallet identity across aggregation and ranking", () => {
    const variants = [{ ...records[0], walletAddress: "Wallet-A" }, { ...records[1], walletAddress: " wallet-a " }];
    expect(deduplicateRecords(variants)).toHaveLength(2);
    expect(deduplicateRecords(variants).map((row) => row.walletAddress)).toEqual(["Wallet-A", "wallet-a"]);
    expect(profitShare(variants).get("Wallet-A")).toBe(0.5);
    expect(rankWallets(variants)).toHaveLength(2);
  });
  it("calculates overlap, profit share, and deterministic ranking", () => { expect(tokenOverlap([...records], [{ ...records[0], tokenId: "sol" }])).toEqual(["sol"]); expect(profitShare([...records]).get("A")).toBeCloseTo(0.8); expect(rankWallets([...records])[0].walletAddress).toBe("A"); });
  it("normalizes UTC windows and reports completeness", () => { expect(utcWindow("2026-01-01", "2026-01-02").start).toBe("2026-01-01T00:00:00.000Z"); expect(completeness(["a", "b"], ["a"], (x) => x)).toEqual({ complete: false, missing: ["b"] }); });
  it("enforces the hard call budget including retries", () => { expect(callBudget(10, 100, 4)).toBe(5000); expect(() => callBudget(10, 101, 4)).toThrow(/5000/); });
  it("rejects malformed runtime responses and public secrets", () => { expect(() => parseCoinGeckoSimplePriceResponse({ solana: { usd: "100" } })).toThrow(); expect(() => getCoinGeckoConfig({ NODE_ENV: "test", COINGECKO_API_KEY: "secret", NEXT_PUBLIC_COINGECKO_API_KEY: "bad" })).toThrow(/Public/); });
  it("requires generatedAt while accepting explicit null", () => { expect(() => parseHouseSnapshot({ ...fixture, generatedAt: undefined })).toThrow(); expect(parseHouseSnapshot({ ...fixture, generatedAt: null }).generatedAt).toBeNull(); });

  it("reads legacy schema-version-one snapshots without accepting unknown versions", () => {
    expect(parseHouseSnapshot({ ...fixture, schemaVersion: 1 }).schemaVersion).toBe(1);
    expect(() => parseHouseSnapshot({ ...fixture, schemaVersion: 3 })).toThrow("snapshot.schemaVersion must be 1 or 2");
  });

  it("withholds unchecked wallet evidence from legacy live snapshots", () => {
    const legacy = parseHouseSnapshot({ ...fixture, schemaVersion: 1, source: "coingecko", coverage: { targetUniverse: 1, candidateCount: 1, validatedTokenCount: 1, pagesFetched: 1, pageLimit: 1, complete: true, gaps: [] } });
    expect(legacy.wallets[0].realizedPnlUsd).toBeNull();
    expect(legacy.wallets[0].positiveTokenCount).toBe(0);
    expect(legacy.walletEvidence[0].observations).toEqual([]);
    expect(legacy.coverage?.complete).toBe(false);
    expect(legacy.coverage?.gaps[0]).toContain("schema-version-1 wallet evidence is withheld");
  });

  it("rejects impossible persisted token enrichment measurements", () => {
    const token = fixture.tokens[0];
    expect(parseHouseSnapshot({ ...fixture, tokens: [{ ...token, holders: [{ time: "2026-04-28T00:00:00.000Z", count: 0 }] }] }).tokens[0].holders?.[0].count).toBe(0);
    expect(() => parseHouseSnapshot({ ...fixture, tokens: [{ ...token, holders: [{ time: "2026-04-28T00:00:00.000Z", count: -1 }] }] })).toThrow("snapshot.tokens[0].holders is invalid");
    expect(() => parseHouseSnapshot({ ...fixture, tokens: [{ ...token, holders: [{ time: "not-a-date", count: 1 }] }] })).toThrow("snapshot.tokens[0].holders is invalid");
    expect(() => parseHouseSnapshot({ ...fixture, tokens: [{ ...token, holders: [{ time: "2026-02-30T00:00:00.000Z", count: 1 }] }] })).toThrow("snapshot.tokens[0].holders is invalid");
    expect(parseHouseSnapshot({ ...fixture, tokens: [{ ...token, holders: [{ time: "2024-02-29T24:00:00Z", count: 1 }] }] }).tokens[0].holders?.[0].count).toBe(1);
    expect(parseHouseSnapshot({ ...fixture, tokens: [{ ...token, holders: [{ time: "2026-04-28T00:00:00.123456Z", count: 1 }] }] }).tokens[0].holders?.[0].count).toBe(1);
    expect(() => parseHouseSnapshot({ ...fixture, tokens: [{ ...token, topHolders: [{ address: "HolderA", sharePercent: 101 }] }] })).toThrow("snapshot.tokens[0].topHolders is invalid");
    const legacy = parseHouseSnapshot({ ...fixture, schemaVersion: 1, tokens: [{ ...token, holders: [{ time: "legacy-holder-time", count: -1 }], topHolders: [{ address: "HolderA", sharePercent: 101 }] }] });
    expect(legacy.tokens[0].holders?.[0].count).toBe(-1);
    expect(legacy.tokens[0].topHolders?.[0].sharePercent).toBe(101);
  });
});

describe("pure helpers", () => { it("rejects unsafe token ids", () => expect(() => canonicalTokenId("solana/../secret")).toThrow()); });

describe("real pipeline orchestration", () => {
  it("keeps the production universe bounded near 300 tokens and deduplicated", () => {
    const tokens = Array.from({ length: 320 }, (_, index) => ({ id: `token-${index}`, symbol: `T${index}`, name: `Token ${index}`, priority: index }));
    expect(buildUniverse([...tokens, tokens[319]], { limit: 300 })).toHaveLength(300);
  });
  it("builds a deterministic bounded hour-0 universe", () => {
    expect(buildUniverse([{ id: "B", symbol: "B", name: "B", priority: 1 }, { id: "a", symbol: "A", name: "A", priority: 2 }, { id: "b", symbol: "B", name: "dup" }], { smallUniverse: true, smallUniverseLimit: 2 }).map((token) => token.id)).toEqual(["a", "b"]);
  });
  it("orchestrates bounded top-trader pages without network access", async () => {
    const result = await ingestTopTraders([{ id: "sol", symbol: "SOL", name: "Sol" }, { id: "jup", symbol: "JUP", name: "Jup" }], async (token, page) => ({ records: [{ walletAddress: "W", tokenId: token.id, realizedPnlUsd: page, won: true, observedAt: `2026-01-0${page}` }], nextPage: page < 2 ? page + 1 : undefined }), { maxPages: 2, retries: 0, concurrency: 2 });
    expect(result).toHaveLength(2);
  });


  it("parses documented nested holder and OHLCV response shapes", () => {
    const topHolders = parseTopHolders({ data: { id: "token", type: "top_holder", attributes: { holders: [{ address: "HolderA", percentage: "31.0041" }, { address: "HolderB", percentage: -1 }] } } });
    expect(topHolders).toEqual([{ address: "HolderA", sharePercent: 31.0041 }]);
    const holders = parseHolders({ data: { id: "token", type: "token_holders_snapshot", attributes: { token_holders_list: [["not-a-date", 42], ["2026-02-30T00:00:00.000Z", 42], ["2026/02/30", 42], ["2026-04-28T00:00:00.000Z", -1], ["2026-04-28T00:00:00.000Z", 52790]] } } });
    expect(holders).toEqual([{ time: "2026-04-28T00:00:00.000Z", count: 52790 }]);
    const ohlcv = parseOhlcv({ data: { id: "token", type: "ohlcv_request_response", attributes: { ohlcv_list: [[1779926400, 82, 84, 79, 80, 31314919], [Number.MAX_SAFE_INTEGER, 82, 84, 79, 80, 31314919], [253402300800, 82, 84, 79, 80, 31314919]] } } });
    expect(ohlcv).toHaveLength(1);
    expect(ohlcv[0]).toMatchObject({ open: 82, close: 80, volume: 31314919 });
    const reversed = parseOhlcv({ data: { id: "token", type: "ohlcv_request_response", attributes: { ohlcv_list: [[1779926400, 82, 84, 79, 80, 31314919], [1779840000, 90, 92, 88, 91, 11314919]] } } });
    expect(reversed.map((point) => point.close)).toEqual([91, 80]);
  });
  it("deduplicates repeated wallet-token aggregates even when fallback timestamps differ", () => {
    const repeated = [
      { ...records[0], observedAt: "2026-01-01T00:00:00Z" },
      { ...records[0], observedAt: "2026-01-01T00:00:01Z" },
    ];
    expect(deduplicateRecords(repeated)).toHaveLength(1);
    expect(rankWallets(repeated)[0]?.score).toBe(100);
  });
  it("excludes market-making, automated, and unsupported top-trader rows", () => {
    const token = { id: "token-one", symbol: "ONE", name: "One" };
    const base = { id: "trader", type: "top_trader", attributes: { address: "Wallet", realized_pnl_usd: "1000", total_buy_count: "10", total_sell_count: "12", total_buy_usd: "900", total_sell_usd: "1900" } };
    expect(parseTopTraderRecord(base, token, "2026-01-01T00:00:00Z").record?.realizedPnlUsd).toBe(1000);
    expect(parseTopTraderRecord({ ...base, attributes: { ...base.attributes, label: "Wintermute Automated Liquidity Bot" } }, token, "2026-01-01T00:00:00Z").rejection).toBe("infrastructure-or-automation");
    expect(parseTopTraderRecord({ ...base, attributes: { ...base.attributes, total_buy_count: "6000", total_sell_count: "5000" } }, token, "2026-01-01T00:00:00Z").rejection).toBe("infrastructure-or-automation");
    expect(parseTopTraderRecord({ ...base, attributes: { ...base.attributes, realized_pnl_usd: "5000" } }, token, "2026-01-01T00:00:00Z").rejection).toBe("unsupported-pnl");
  });
  it("honors pagination bounds and rejects a zero page limit", async () => {
    const pages: number[] = [];
    await ingestTopTraders([{ id: "sol", symbol: "SOL", name: "Sol" }], async (_token, page) => { pages.push(page); return { records: [], nextPage: page < 3 ? page + 1 : undefined }; }, { maxPages: 2, retries: 0 });
    expect(pages).toEqual([1, 2]);
    await expect(ingestTopTraders([], async () => ({ records: [] }), { maxPages: 0 })).rejects.toThrow(/bounds/);
  });
  it("calculates overlap, concentration, sensitivity, labels, and a contract snapshot", () => {
    const rows = [
      { walletAddress: "A", tokenId: "one", realizedPnlUsd: 100, won: true, observedAt: "1" },
      { walletAddress: "A", tokenId: "two", realizedPnlUsd: 50, won: true, observedAt: "1" },
      { walletAddress: "B", tokenId: "one", realizedPnlUsd: 50, won: false, observedAt: "1" },
    ];
    expect(crossTokenRepeatWalletOverlap(rows)[0]).toMatchObject({ walletAddress: "A", overlapCount: 2 });
    expect(concentrationDistribution(rows).shares[0]).toBeCloseTo(0.25);
    expect(concentrationDistribution(rows).gini).toBeCloseTo(0.25);
    expect(sensitivityByOverlap(rows).map((row) => row.walletCount)).toEqual([1, 0, 0]);
    expect(labelledBreakdown(rows, { A: "fund" })[0]).toMatchObject({ label: "fund", walletCount: 1, profitShare: 0.75 });
    const snapshot = houseSnapshotFromRecords(rows, [{ id: "one", symbol: "ONE", name: "One", priceUsd: null, priceChange24hPercent: null, marketCapUsd: null }], "window", "2026-01-01T00:00:00.000Z", "coingecko", undefined, new Map([["A", { pnlUsd: -20, tradesAvailable: true }]]));
    expect(snapshot.wallets[0]).toMatchObject({ address: "A", rank: 1, tokenCount: 2, positiveTokenCount: 2 });
    const mixedRows = [...rows, { walletAddress: "A", tokenId: "three", realizedPnlUsd: -10, won: false, observedAt: "1" }];
    expect(houseSnapshotFromRecords(mixedRows, [{ id: "one", symbol: "ONE", name: "One", priceUsd: null, priceChange24hPercent: null, marketCapUsd: null }], "window").wallets[0]).toMatchObject({ tokenCount: 3, positiveTokenCount: 2 });
    expect(snapshot.walletEnrichment).toEqual({ A: { pnlUsd: -20, tradesAvailable: true } });
    expect(snapshot.walletEvidence.find((entry) => entry.address === "A")?.observations.every((observation) => observation.userPnlUsd === null && observation.userExitedBeforeWinner === null)).toBe(true);
    expect(parseHouseSnapshot(snapshot).walletEnrichment?.A).toEqual({ pnlUsd: -20, tradesAvailable: true });
  });
});
