import { describe, expect, it } from "vitest";
import { aggregateClosedSwapPositions, type HeliusEnhancedTx } from "@/lib/server/helius-wallet";
import { parseHouseSnapshot } from "@/lib/contracts";
import fixture from "@/fixtures/pipeline.json";

const WALLET = "FundHfY8oo8J9KYGyfXFFuQCHe7Z1VBNmsj84eMcdYs4";
const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

describe("aggregateClosedSwapPositions", () => {
  it("handles same-timestamp newest-first order, preserves residual 95%+5% sells, and classifies SOL+USDC buys accurately", () => {
    const snapshot = parseHouseSnapshot(fixture);
    const mintResidual = "25XZpzscjurrU8PZrfo6H2smA3pTc44mcYnJYLb2Ly6p";
    const mintMixedBuy = "2fCgVHrJewLLAbMsPA2AqGbKVtMwAtogUTAYKoSLLVQi";
    const mintSameTs = "3797bemmrgzbwqxc6dubevdpzeqcbwus3desan19hgr7";
    const mintUsdcPure = "4jl9dg9fqg5x8bktrb68qvwq462vqcmpehae4x8ejcrj";
    const airdropMint = "ANTBTZQ1EUuTxUs3tfeampxdqTWPHmwyJmcWj4xoAyNe";

    // Supplied in newest-first Helius order:
    const txs: HeliusEnhancedTx[] = [
      // Zero-quote airdrop spam (ignored)
      {
        signature: "sig-airdrop",
        timestamp: 1_700_012_000,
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
      // Same-timestamp swaps (newest-first: sell2, buy2, sell1, buy1 -> must yield 2 cycles!)
      {
        signature: "sig-same-sell2",
        slot: 200,
        timestamp: 1_700_011_000,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: 2_000_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: mintSameTs, rawTokenAmount: { tokenAmount: "-100", decimals: 0 } },
            ],
          },
        ],
      },
      {
        signature: "sig-same-buy2",
        slot: 200,
        timestamp: 1_700_011_000,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: -3_000_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: mintSameTs, rawTokenAmount: { tokenAmount: "100", decimals: 0 } },
            ],
          },
        ],
      },
      {
        signature: "sig-same-sell1",
        slot: 200,
        timestamp: 1_700_011_000,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: 2_000_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: mintSameTs, rawTokenAmount: { tokenAmount: "-100", decimals: 0 } },
            ],
          },
        ],
      },
      {
        signature: "sig-same-buy1",
        slot: 200,
        timestamp: 1_700_011_000,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: -1_000_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: mintSameTs, rawTokenAmount: { tokenAmount: "100", decimals: 0 } },
            ],
          },
        ],
      },
      // Pure USDC (+$10) with small tx fee -> WIN
      {
        signature: "sig-usdc-sell",
        timestamp: 1_700_010_500,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: -500_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: USDC_MINT, rawTokenAmount: { tokenAmount: "30000000", decimals: 6 } },
              { userAccount: WALLET, mint: mintUsdcPure, rawTokenAmount: { tokenAmount: "-1000", decimals: 2 } },
            ],
          },
        ],
      },
      {
        signature: "sig-usdc-buy",
        timestamp: 1_700_010_000,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: -500_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: USDC_MINT, rawTokenAmount: { tokenAmount: "-20000000", decimals: 6 } },
              { userAccount: WALLET, mint: mintUsdcPure, rawTokenAmount: { tokenAmount: "1000", decimals: 2 } },
            ],
          },
        ],
      },
      // Single-tx mixed buy: 0.01 SOL + 0.10 USDC, then sell for 0.20 USDC -> -$1.40 LOSS (NOT win!)
      {
        signature: "sig-mixed-sell",
        timestamp: 1_700_009_500,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: 0,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: USDC_MINT, rawTokenAmount: { tokenAmount: "200000", decimals: 6 } },
              { userAccount: WALLET, mint: mintMixedBuy, rawTokenAmount: { tokenAmount: "-100", decimals: 0 } },
            ],
          },
        ],
      },
      {
        signature: "sig-mixed-buy",
        timestamp: 1_700_009_000,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: -10_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: USDC_MINT, rawTokenAmount: { tokenAmount: "-100000", decimals: 6 } },
              { userAccount: WALLET, mint: mintMixedBuy, rawTokenAmount: { tokenAmount: "100", decimals: 0 } },
            ],
          },
        ],
      },
      // Buy 100 (-1 SOL), sell 95 (+0.9 SOL), then sell 5 (+0.2 SOL) -> must stay 1 WIN (+0.1 SOL)!
      {
        signature: "sig-res-sell2",
        timestamp: 1_700_008_500,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: 200_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: mintResidual, rawTokenAmount: { tokenAmount: "-5", decimals: 0 } },
            ],
          },
        ],
      },
      {
        signature: "sig-res-sell1",
        timestamp: 1_700_008_200,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: 900_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: mintResidual, rawTokenAmount: { tokenAmount: "-95", decimals: 0 } },
            ],
          },
        ],
      },
      {
        signature: "sig-res-buy",
        timestamp: 1_700_008_000,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: -1_000_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: mintResidual, rawTokenAmount: { tokenAmount: "100", decimals: 0 } },
            ],
          },
        ],
      },
    ];

    const result = aggregateClosedSwapPositions(WALLET, txs, snapshot);
    // 2 sameTs cycles (1 WIN +1 SOL, 1 LOSS -1 SOL) + 1 pureUSDC WIN + 1 mixedBuy LOSS + 1 residual WIN = 5 closed
    expect(result.closedRoundTrips).toBe(5);
    expect(result.classifiedRoundTrips).toBe(5);
    expect(result.winningRoundTrips).toBe(3);
    expect(result.sampledWinRatePercent).toBe(60);
    expect(result.openMintsCount).toBe(0);

    const resPos = result.positions.find((p) => p.mint === mintResidual);
    expect(resPos?.netSol).toBeCloseTo(0.1, 4);
    expect(resPos?.won).toBe(true);

    const mixedPos = result.positions.find((p) => p.mint === mintMixedBuy);
    expect(mixedPos?.hadSolLeg).toBe(true);
    expect(mixedPos?.won).toBe(false);
  });
});
