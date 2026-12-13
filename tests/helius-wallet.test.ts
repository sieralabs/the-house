import { describe, expect, it } from "vitest";
import { aggregateClosedSwapPositions, type HeliusEnhancedTx } from "@/lib/server/helius-wallet";
import { parseHouseSnapshot } from "@/lib/contracts";
import fixture from "@/fixtures/pipeline.json";

const WALLET = "FundHfY8oo8J9KYGyfXFFuQCHe7Z1VBNmsj84eMcdYs4";

describe("aggregateClosedSwapPositions", () => {
  it("computes closed token wins/losses from SOL & USDC swaps and ignores zero-quote airdrops", () => {
    const snapshot = parseHouseSnapshot(fixture);
    const mintA = "25XZpzscjurrU8PZrfo6H2smA3pTc44mcYnJYLb2Ly6p";
    const mintB = "2fCgVHrJewLLAbMsPA2AqGbKVtMwAtogUTAYKoSLLVQi";
    const airdropMint = "ANTBTZQ1EUuTxUs3tfeampxdqTWPHmwyJmcWj4xoAyNe";

    const txs: HeliusEnhancedTx[] = [
      // Buy mintA with 1.0 SOL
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
      // Sell mintA for 1.5 SOL -> +0.5 SOL win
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
      // Buy mintB with 2.0 SOL, sell for 1.2 SOL -> -0.8 SOL loss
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
      // Zero-quote airdrop spam (should be ignored cleanly)
      {
        signature: "sig-airdrop",
        timestamp: 1_700_010_900,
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
    expect(result.closedRoundTrips).toBe(2);
    expect(result.winningRoundTrips).toBe(1);
    expect(result.sampledWinRatePercent).toBe(50);
    expect(result.totalClosedNetSol).toBeCloseTo(-0.3, 4);
    expect(result.windowHours).toBe(2);
    expect(result.positions.some((p) => p.mint === airdropMint)).toBe(false);
    expect(result.positions[0]?.won).toBe(false); // | -0.8 | > | +0.5 |
    expect(result.positions[1]?.won).toBe(true);
  });
});
