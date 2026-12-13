import { describe, expect, it } from "vitest";
import { humanCoverageGap, summarizeCoverageGaps } from "@/lib/weekly";

describe("weekly coverage notes", () => {
  it("preserves separators inside rejected token identifiers", () => {
    expect(humanCoverageGap("foo: no top-trader rows_xyz: invalid token id rejected from universe")).toBe(
      "foo: no top-trader rows_xyz: provider token identifier was invalid, so that market was omitted from coverage.",
    );
  });

  it("does not call zero validated trader rows partial coverage", () => {
    expect(humanCoverageGap("token-a: no top-trader rows passed wallet, realized-PnL, activity, and timestamp validation")).toBe(
      "token-a: no validated trader evidence was recorded for this token.",
    );
  });

  it("groups repeated provider gap rows into counted human summaries", () => {
    expect(summarizeCoverageGaps([
      "token-a: top-trader fetch failed (CoinGecko status 404)",
      "token-b: top-trader fetch failed (CoinGecko status 404)",
      "token-a: no top-trader rows passed wallet, realized-PnL, activity, and timestamp validation",
      "token-c: 3 automated, infrastructure, or unsupported top-trader row(s) excluded from wallet evidence",
      "token-d: wallet trades endpoint unavailable",
      "token-e: wallet trades endpoint unavailable",
      "solana_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaal: holders chart endpoint unavailable",
      "solana_bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb: holders chart endpoint unavailable",
      "solana_cccccccccccccccccccccccccccccccc: OHLCV response contained 2 invalid candle(s); partial history retained",
      "solana_dddddddddddddddddddddddddddddddd: OHLCV response contained 5 invalid candle(s); partial history retained",
      "foo: no top-trader rows_xyz: invalid token id rejected from universe",
    ])).toEqual([
      "Provider top-trader evidence is unavailable for 2 token entries; affected wallets were not inferred.",
      "No validated trader evidence was recorded for 1 token entry.",
      "Automated, infrastructure, or unsupported top-trader rows were excluded across 1 token entry.",
      "Wallet trade-history evidence is unavailable from the provider for 2 wallet entries.",
      "Coverage detail affected 2 token entries: Holders chart endpoint unavailable.",
      "Coverage detail affected 2 token entries: OHLCV response contained invalid candle(s); partial history retained.",
      "Provider token identifiers were invalid for 1 market entry; those markets were omitted from coverage.",
    ]);
  });
});
