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
    const mintDustRebuy = "52sS7rBgRebuy1111111111111111111111111111111";
    const airdropMint = "ANTBTZQ1EUuTxUs3tfeampxdqTWPHmwyJmcWj4xoAyNe";

    // Supplied in newest-first Helius order:
    const txs: HeliusEnhancedTx[] = [
      // Dust-complete cycle (buy 100 for 1 SOL, sell 99 for 2 SOL) followed by rebuy 100 for 3 SOL
      {
        signature: "sig-dust-rebuy",
        timestamp: 1_700_012_100,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: -3_000_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: mintDustRebuy, rawTokenAmount: { tokenAmount: "100", decimals: 0 } },
            ],
          },
        ],
      },
      {
        signature: "sig-dust-sell99",
        timestamp: 1_700_012_060,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: 2_000_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: mintDustRebuy, rawTokenAmount: { tokenAmount: "-99", decimals: 0 } },
            ],
          },
        ],
      },
      {
        signature: "sig-dust-buy100",
        timestamp: 1_700_012_030,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: -1_000_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: mintDustRebuy, rawTokenAmount: { tokenAmount: "100", decimals: 0 } },
            ],
          },
        ],
      },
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
    // 2 sameTs + 1 pureUSDC + 1 mixedBuy + 1 residual + 1 dustRebuy prior cycle = 6 closed, 1 open rebuy
    expect(result.closedRoundTrips).toBe(6);
    expect(result.classifiedRoundTrips).toBe(6);
    expect(result.winningRoundTrips).toBe(4);
    expect(result.sampledWinRatePercent).toBe(66.7);
    expect(result.openMintsCount).toBe(1);

    const dustPos = result.positions.find((p) => p.mint === mintDustRebuy);
    expect(dustPos?.netSol).toBeCloseTo(1, 4);
    expect(dustPos?.won).toBe(true);

    const resPos = result.positions.find((p) => p.mint === mintResidual);
    expect(resPos?.netSol).toBeCloseTo(0.1, 4);
    expect(resPos?.won).toBe(true);

    const mixedPos = result.positions.find((p) => p.mint === mintMixedBuy);
    expect(mixedPos?.hadSolLeg).toBe(true);
    expect(mixedPos?.won).toBe(false);
  });

  it("carries leftover residual quantity into a subsequent rebuy cycle without copying quote flows", () => {
    const snapshot = parseHouseSnapshot(fixture);
    const mintCarry = "7carryLeftover11111111111111111111111111111";

    // Supplied in newest-first Helius order:
    // buy 100 (-1 SOL), sell 99 (+2 SOL), buy 1 (-0.03 SOL), sell 2 (+0.06 SOL)
    const txs: HeliusEnhancedTx[] = [
      {
        signature: "sig-carry-sell2",
        timestamp: 1_700_020_300,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: 60_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: mintCarry, rawTokenAmount: { tokenAmount: "-2", decimals: 0 } },
            ],
          },
        ],
      },
      {
        signature: "sig-carry-buy1",
        timestamp: 1_700_020_200,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: -30_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: mintCarry, rawTokenAmount: { tokenAmount: "1", decimals: 0 } },
            ],
          },
        ],
      },
      {
        signature: "sig-carry-sell99",
        timestamp: 1_700_020_100,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: 2_000_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: mintCarry, rawTokenAmount: { tokenAmount: "-99", decimals: 0 } },
            ],
          },
        ],
      },
      {
        signature: "sig-carry-buy100",
        timestamp: 1_700_020_000,
        accountData: [
          {
            account: WALLET,
            nativeBalanceChange: -1_000_000_000,
            tokenBalanceChanges: [
              { userAccount: WALLET, mint: mintCarry, rawTokenAmount: { tokenAmount: "100", decimals: 0 } },
            ],
          },
        ],
      },
    ];

    const result = aggregateClosedSwapPositions(WALLET, txs, snapshot);
    expect(result.closedRoundTrips).toBe(2);
    expect(result.classifiedRoundTrips).toBe(2);
    expect(result.winningRoundTrips).toBe(2);
    expect(result.openMintsCount).toBe(0);
    const nets = result.positions.map((p) => Number(p.netSol.toFixed(4))).sort((a, b) => a - b);
    expect(nets).toEqual([0.03, 1]);
  });
});
