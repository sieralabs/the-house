import { describe, expect, it } from "vitest";
import { snapshot } from "@/data/snapshot";
import { concentrationDistribution, isWalletPnlStatisticalOutlier, labelCoverage, overlapEdges, positivePnlOutlierThreshold, tokenByParam, topTraderProfitShare } from "@/lib/analytics";
import type { HouseSnapshot } from "@/lib/contracts";

describe("dashboard analytics", () => {
  it("returns an explicit insufficient-data state for a one-wallet fixture", () => {
    expect(topTraderProfitShare(snapshot).value).toBeNull();
    expect(topTraderProfitShare(snapshot).label).toBe("Insufficient data");
  });

  it("calculates top-trader share from positive realized profit only", () => {
    const data = { ...snapshot, wallets: [
      { ...snapshot.wallets[0], realizedPnlUsd: 300 },
      { ...snapshot.wallets[0], address: "2", rank: 2, realizedPnlUsd: 100 },
      { ...snapshot.wallets[0], address: "3", rank: 3, realizedPnlUsd: -50 },
    ] };
    expect(topTraderProfitShare(data).value).toBeCloseTo(0.75);
  });


  it("withholds robust statistical PnL outliers from aggregate metrics", () => {
    const wallets = [10, 12, 11, 13, 12, 10, 11, 12, 5_000].map((pnl, index) => ({ ...snapshot.wallets[0], address: `w${index}`, rank: index + 1, realizedPnlUsd: pnl }));
    const threshold = positivePnlOutlierThreshold(wallets);
    expect(threshold).not.toBeNull();
    expect(isWalletPnlStatisticalOutlier(wallets[8], threshold)).toBe(true);
    expect(topTraderProfitShare({ ...snapshot, wallets }).value).toBeCloseTo(13 / (10 + 12 + 11 + 13 + 12 + 10 + 11 + 12));
  });
  it("keeps zero-IQR outlier fences active without excluding equal values", () => {
    const wallets = [10, 10, 10, 10, 10, 10, 10, 10, 5_000].map((pnl, index) => ({ ...snapshot.wallets[0], address: `z${index}`, rank: index + 1, realizedPnlUsd: pnl }));
    const threshold = positivePnlOutlierThreshold(wallets);
    expect(threshold).toBe(10);
    expect(isWalletPnlStatisticalOutlier(wallets[8], threshold)).toBe(true);
    const equal = wallets.slice(0, 8);
    expect(positivePnlOutlierThreshold(equal)).toBe(10);
    expect(equal.some((wallet) => isWalletPnlStatisticalOutlier(wallet, 10))).toBe(false);
  });

  it("derives overlap and concentration without mutating the snapshot", () => {
    const shared = snapshot.walletEvidence[0].observations[0];
    const data: HouseSnapshot = { ...snapshot,
      wallets: [...snapshot.wallets, { ...snapshot.wallets[0], address: "2", rank: 2 }],
      walletEvidence: [
        snapshot.walletEvidence[0],
        { ...snapshot.walletEvidence[0], address: "2", observations: [shared, { ...snapshot.walletEvidence[0].observations[1], tokenId: "other-beta" }, { ...snapshot.walletEvidence[0].observations[2], tokenId: "other-gamma" }] },
      ] };
    expect(overlapEdges(data)).toEqual([{ left: snapshot.walletEvidence[0].address, right: "2", overlap: 1 }]);
    expect(concentrationDistribution(data)[0]?.count).toBe(2);
  });

  it("returns no concentration rows when no wallet is qualified", () => {
    const data: HouseSnapshot = { ...snapshot, wallets: [{ ...snapshot.wallets[0], positiveTokenCount: 1 }] };
    expect(concentrationDistribution(data)).toEqual([]);
    expect(overlapEdges(data)).toEqual([]);
  });

  it("supports labelled/unlabelled fallback and token route params", () => {
    const data: HouseSnapshot = { ...snapshot, tokens: [{ ...snapshot.tokens[0], mint: "mint-alpha", labelled: false }, { ...snapshot.tokens[0], id: "two", symbol: "TWO", labelled: true }] };
    expect(labelCoverage(data)).toEqual({ labelled: 1, unlabelled: 1, total: 2 });
    expect(tokenByParam(data, "mint-alpha")?.id).toBe(snapshot.tokens[0].id);
    expect(tokenByParam(data, "TWO")?.id).toBe("two");
  });
});
