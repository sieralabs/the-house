import { describe, expect, it } from "vitest";
import fixture from "@/fixtures/pipeline.json";
import { parseHouseSnapshot, parseCoinGeckoSimplePriceResponse } from "@/lib/contracts";
import { callBudget, canonicalTokenId, completeness, deduplicateRecords, profitShare, rankWallets, tokenOverlap, utcWindow } from "@/lib/pipeline";
import { getCoinGeckoConfig } from "@/lib/server/coingecko";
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
    expect(deduplicateRecords(variants)).toHaveLength(1);
    expect(profitShare(variants).get("wallet-a")).toBe(1);
    expect(rankWallets(variants)).toHaveLength(1);
  });
  it("calculates overlap, profit share, and deterministic ranking", () => { expect(tokenOverlap([...records], [{ ...records[0], tokenId: "sol" }])).toEqual(["sol"]); expect(profitShare([...records]).get("a")).toBeCloseTo(0.8); expect(rankWallets([...records])[0].walletAddress).toBe("a"); });
  it("normalizes UTC windows and reports completeness", () => { expect(utcWindow("2026-01-01", "2026-01-02").start).toBe("2026-01-01T00:00:00.000Z"); expect(completeness(["a", "b"], ["a"], (x) => x)).toEqual({ complete: false, missing: ["b"] }); });
  it("enforces the hard call budget including retries", () => { expect(callBudget(10, 100, 4)).toBe(5000); expect(() => callBudget(10, 101, 4)).toThrow(/5000/); });
  it("rejects malformed runtime responses and public secrets", () => { expect(() => parseCoinGeckoSimplePriceResponse({ solana: { usd: "100" } })).toThrow(); expect(() => getCoinGeckoConfig({ NODE_ENV: "test", COINGECKO_API_KEY: "secret", NEXT_PUBLIC_COINGECKO_API_KEY: "bad" })).toThrow(/Public/); });
  it("requires generatedAt while accepting explicit null", () => { expect(() => parseHouseSnapshot({ ...fixture, generatedAt: undefined })).toThrow(); expect(parseHouseSnapshot({ ...fixture, generatedAt: null }).generatedAt).toBeNull(); });
});

describe("pure helpers", () => { it("rejects unsafe token ids", () => expect(() => canonicalTokenId("solana/../secret")).toThrow()); });
