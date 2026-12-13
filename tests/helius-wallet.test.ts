import { describe, expect, it } from "vitest";
import { aggregateClosedSwapPositions, type HeliusEnhancedTx } from "@/lib/server/helius-wallet";
import { parseHouseSnapshot } from "@/lib/contracts";
import fixture from "@/fixtures/pipeline.json";

const WALLET = "FundHfY8oo8J9KYGyfXFFuQCHe7Z1VBNmsj84eMcdYs4";
const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

describe("aggregateClosedSwapPositions", () => {
  it("finalizes completed cycles before reopened purchases, excludes partial sells, and classifies small SOL buys honestly", () => {
    const snapshot = parseHouseSnapshot(fixture);
    const mintA = "25XZpzscjurrU8PZrfo6H2smA3pTc44mcYnJYLb2Ly6p";
    const mintB = "2fCgVHrJewLLAbMsPA2AqGbKVtMwAtogUTAYKoSLLVQi";
    const mintPartial = "3797bemmrgzbwqxc6dubevdpzeqcbwus3desan19hgr7";
    const mintUsdcWin = "4jl9dg9fqg5x8bktrb68qvwq462vqcmpehae4x8ejcrj";
    const mintSmallSolLoss = "52sS7rBg111111111111111111111111111111111111";
    const airdropMint = "ANTBTZQ1EUuTxUs3tfeampxdqTWPHmwyJmcWj4xoAyNe";

    const txs: HeliusEnhancedTx[] = [
      // MintA: buy 5, sell 5 (+0.5 SOL win), then re-open buy 5 later
      {
        signature: "sig-buy-a1",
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
        signature: "sig-sell-a1",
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
      {
        signature: "sig-reopen-a2",
        timestamp: 1_700_007_500,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: -500_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: mintA, rawTokenAmount: { tokenAmount: "2500000", decimals: 6 } },
            ],
          },
        ],
      },
      // MintB: -0.8 SOL loss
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
      // Partial sell (bought 100, sold 1 -> 99 remaining)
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
      // Pure USDC swap (+$10 USDC) with small SOL tx fees -> WIN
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
      // Small 0.01 SOL buy -> 0.10 USDC sell (with SOL=$150 in fixture, -$1.40 -> LOSS)
      {
        signature: "sig-small-sol-buy",
        timestamp: 1_700_011_650,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: -10_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: mintSmallSolLoss, rawTokenAmount: { tokenAmount: "100000000", decimals: 6 } },
            ],
          },
        ],
      },
      {
        signature: "sig-small-usdc-sell",
        timestamp: 1_700_011_700,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: 0,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: USDC_MINT, rawTokenAmount: { tokenAmount: "100000", decimals: 6 } },
              { userAccount: WALLET, mint: mintSmallSolLoss, rawTokenAmount: { tokenAmount: "-100000000", decimals: 6 } },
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
    expect(result.closedRoundTrips).toBe(4);
    expect(result.classifiedRoundTrips).toBe(4);
    expect(result.winningRoundTrips).toBe(2);
    expect(result.sampledWinRatePercent).toBe(50);
    // Reopened mintA open cycle + partial mintPartial open cycle = 2 open mints
    expect(result.openMintsCount).toBe(2);
    expect(result.positions.some((p) => p.mint === mintA && p.won === true)).toBe(true);
    expect(result.positions.some((p) => p.mint === mintSmallSolLoss && p.won === false)).toBe(true);
    expect(result.positions.some((p) => p.mint === airdropMint)).toBe(false);
    expect(result.positions.some((p) => p.mint === mintPartial)).toBe(false);
  });
});
