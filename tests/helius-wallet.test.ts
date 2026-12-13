import { describe, expect, it } from "vitest";
import { aggregateClosedSwapPositions, type HeliusEnhancedTx } from "@/lib/server/helius-wallet";
import { parseHouseSnapshot } from "@/lib/contracts";
import fixture from "@/fixtures/pipeline.json";

const WALLET = "FundHfY8oo8J9KYGyfXFFuQCHe7Z1VBNmsj84eMcdYs4";
const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

describe("aggregateClosedSwapPositions", () => {
  it("computes closed token wins/losses, ignores airdrops and partial sells, and respects stablecoin profits over small SOL fees", () => {
    const snapshot = parseHouseSnapshot(fixture);
    const mintA = "25XZpzscjurrU8PZrfo6H2smA3pTc44mcYnJYLb2Ly6p";
    const mintB = "2fCgVHrJewLLAbMsPA2AqGbKVtMwAtogUTAYKoSLLVQi";
    const mintPartial = "3797bemmrgzbwqxc6dubevdpzeqcbwus3desan19hgr7";
    const mintUsdcWin = "4jl9dg9fqg5x8bktrb68qvwq462vqcmpehae4x8ejcrj";
    const airdropMint = "ANTBTZQ1EUuTxUs3tfeampxdqTWPHmwyJmcWj4xoAyNe";

    const txs: HeliusEnhancedTx[] = [
      // Fully closed winning SOL round-trip (+0.5 SOL)
      {
        signature: "sig-buy-a",
        timestamp: 1_700_003_600,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: -1_000_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: mintA, rawTokenAmount: { tokenAmount: "5000000", decimals: 6 } },
            ],
          },
        ],
      },
      {
        signature: "sig-sell-a",
        timestamp: 1_700_007_200,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: 1_500_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: mintA, rawTokenAmount: { tokenAmount: "-5000000", decimals: 6 } },
            ],
          },
        ],
      },
      // Fully closed losing SOL round-trip (-0.8 SOL)
      {
        signature: "sig-buy-b",
        timestamp: 1_700_008_000,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: -2_000_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: mintB, rawTokenAmount: { tokenAmount: "10000", decimals: 2 } },
            ],
          },
        ],
      },
      {
        signature: "sig-sell-b",
        timestamp: 1_700_010_800,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: 1_200_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: mintB, rawTokenAmount: { tokenAmount: "-10000", decimals: 2 } },
            ],
          },
        ],
      },
      // Partial sell (bought 100, sold 1 -> 99 remaining): MUST NOT classify as closed
      {
        signature: "sig-partial-buy",
        timestamp: 1_700_011_000,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: -1_000_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: mintPartial, rawTokenAmount: { tokenAmount: "100000000", decimals: 6 } },
            ],
          },
        ],
      },
      {
        signature: "sig-partial-sell",
        timestamp: 1_700_011_200,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: 20_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: mintPartial, rawTokenAmount: { tokenAmount: "-1000000", decimals: 6 } },
            ],
          },
        ],
      },
      // Profitable USDC trade (+$10 USDC) with -0.001 SOL tx fee: MUST classify WIN
      {
        signature: "sig-usdc-buy",
        timestamp: 1_700_011_400,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: -500_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: USDC_MINT, rawTokenAmount: { tokenAmount: "-20000000", decimals: 6 } },
              { userAccount: WALLET, mint: mintUsdcWin, rawTokenAmount: { tokenAmount: "1000", decimals: 2 } },
            ],
          },
        ],
      },
      {
        signature: "sig-usdc-sell",
        timestamp: 1_700_011_600,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: -500_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: USDC_MINT, rawTokenAmount: { tokenAmount: "30000000", decimals: 6 } },
              { userAccount: WALLET, mint: mintUsdcWin, rawTokenAmount: { tokenAmount: "-1000", decimals: 2 } },
            ],
          },
        ],
      },
      // Zero-quote airdrop spam (ignored)
      {
        signature: "sig-airdrop",
        timestamp: 1_700_011_800,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: 0,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: airdropMint, rawTokenAmount: { tokenAmount: "3130", decimals: 6 } },
            ],
          },
        ],
      },
    ];

    const result = aggregateClosedSwapPositions(WALLET, txs, snapshot);
    expect(result.closedRoundTrips).toBe(3);
    expect(result.winningRoundTrips).toBe(2);
    expect(result.sampledWinRatePercent).toBe(66.7);
    expect(result.openMintsCount).toBe(1);
    expect(result.positions.some((p) => p.mint === airdropMint)).toBe(false);
    expect(result.positions.some((p) => p.mint === mintPartial)).toBe(false);
    const usdcPos = result.positions.find((p) => p.mint === mintUsdcWin);
    expect(usdcPos?.won).toBe(true);
    expect(usdcPos?.netStableUsd).toBe(10);
  });
});
