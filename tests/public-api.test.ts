import { describe, expect, it } from "vitest";
import { snapshot } from "@/data/snapshot";
import {
  parseTokenQuery,
  publicTokens,
  publicWallet,
  publicWatchlist,
  publicWeekly,
  qualifiedRepeatWinnerRank,
} from "@/lib/public-api";
import { extractSetApiKeyDetail } from "@/components/ApiPlayground";

describe("public snapshot API payloads", () => {
  it("returns watchlist rows with snapshot metadata and no win-rate fabrication", () => {
    const response = publicWatchlist(snapshot);
    expect(response.generatedAt).toBe(snapshot.generatedAt);
    expect(response.source).toBe(snapshot.source);
    expect(response.analysisWindow).toBe(snapshot.analysisWindow);
    expect(response.coverage).toBeNull();
    expect(response.totalQualified).toBe(1);
    expect(response.wallets).toHaveLength(1);
    expect(response.wallets[0]).toMatchObject({
      rank: 1,
      address: snapshot.wallets[0].address,
      positiveTokenCount: 3,
      evidenceRows: 3,
      winRatePercent: null,
    });
  });

  it("paginates and searches tokens while reporting honest coverage counts", () => {
    const query = parseTokenQuery(new URLSearchParams("search=alpha&page=1&pageSize=2"));
    expect(query).toEqual({ search: "alpha", page: 1, pageSize: 2 });
    if ("error" in query) throw new Error(query.error);
    const response = publicTokens(snapshot, query);
    expect(response.total).toBe(1);
    expect(response.tokens).toHaveLength(1);
    expect(response.tokens[0].symbol).toBe("ALPHA");
    expect(response.tokens[0].evidenceRows).toBe(1);
    expect(response.coverageCounts).toEqual({ ohlcvPaths: 0, topHolderSnapshots: 0, houseSold: 0, totalTokens: 3 });
  });

  it("rejects invalid token pagination", () => {
    expect(parseTokenQuery(new URLSearchParams("page=0"))).toEqual({ error: "page must be at least 1." });
    expect(parseTokenQuery(new URLSearchParams("pageSize=101"))).toEqual({ error: "pageSize must be between 1 and 100." });
    expect(parseTokenQuery(new URLSearchParams("page=x"))).toEqual({ error: "page and pageSize must be positive integers." });
  });

  it("returns weekly metadata without win-rate fabrication and matches watchlist #1", () => {
    const response = publicWeekly(snapshot);
    const watchlist = publicWatchlist(snapshot);
    expect(response.repeatWinnerScreen.minimumPositiveTokens).toBe(3);
    expect(response.repeatWinnerScreen.winners).toHaveLength(1);
    expect(response.repeatWinnerScreen.winners[0].address).toBe(watchlist.wallets[0].address);
    expect(response.repeatWinnerScreen.winners[0].winRatePercent).toBeNull();
    expect(response.limitations.join(" ")).toContain("Win rate is unavailable");
  });

  it("returns wallet evidence with metadata and null public win rate", () => {
    const response = publicWallet(snapshot, snapshot.wallets[0].address);
    expect(response.generatedAt).toBe(snapshot.generatedAt);
    expect(qualifiedRepeatWinnerRank(snapshot, snapshot.wallets[0].address)).toEqual({
      watchlistRank: 1,
      pnlRank: 1,
      totalQualified: 1,
      totalWallets: 1,
      snapshotRank: 1,
    });
    expect(qualifiedRepeatWinnerRank(snapshot, "11111111111111111111111111111112")).toEqual({
      watchlistRank: null,
      pnlRank: null,
      totalQualified: 1,
      totalWallets: 1,
      snapshotRank: null,
    });
    expect(response.qualifiedRepeatWinner).toBe(true);
    expect(response.wallet?.winRatePercent).toBeNull();
    expect(response.evidence?.observations).toHaveLength(3);
  });

  it("ranks watchlist wallets by multi-token recurrence before single-period PnL by default", () => {
    const multi = {
      ...snapshot,
      wallets: [
        { address: "11111111111111111111111111111112", rank: 1, realizedPnlUsd: 4000, winRatePercent: null, tokenCount: 3, positiveTokenCount: 3 },
        { address: "11111111111111111111111111111113", rank: 2, realizedPnlUsd: 500, winRatePercent: null, tokenCount: 24, positiveTokenCount: 24 },
      ],
    };
    const byRec = publicWatchlist(multi, 5, "recurrence");
    expect(byRec.wallets.map((w) => w.address)).toEqual([
      "11111111111111111111111111111113",
      "11111111111111111111111111111112",
    ]);
    const byPnl = publicWatchlist(multi, 5, "pnl");
    expect(byPnl.wallets.map((w) => w.address)).toEqual([
      "11111111111111111111111111111112",
      "11111111111111111111111111111113",
    ]);
  });

  it("places primary data before summarized coverage gaps across all public endpoints", () => {
    const withRawGaps = {
      ...snapshot,
      coverage: {
        targetUniverse: 300,
        candidateCount: 340,
        validatedTokenCount: 300,
        pagesFetched: 17,
        pageLimit: 20,
        complete: false,
        gaps: [
          "solana_aaa: top-trader fetch failed (CoinGecko status 404)",
          "solana_bbb: top-trader fetch failed (CoinGecko status 404)",
          "solana_ccc: 4 automated, infrastructure, or unsupported top-trader row(s) excluded from wallet evidence",
        ],
      },
    };
    const wl = publicWatchlist(withRawGaps);
    const tk = publicTokens(withRawGaps, { search: "", page: 1, pageSize: 4 });
    const wk = publicWeekly(withRawGaps);
    const wlt = publicWallet(withRawGaps, snapshot.wallets[0].address);

    expect(Object.keys(wl).indexOf("wallets")).toBeLessThan(Object.keys(wl).indexOf("coverage"));
    expect(Object.keys(tk).indexOf("tokens")).toBeLessThan(Object.keys(tk).indexOf("coverage"));
    expect(Object.keys(wk).indexOf("repeatWinnerScreen")).toBeLessThan(Object.keys(wk).indexOf("coverage"));
    expect(Object.keys(wlt).indexOf("wallet")).toBeLessThan(Object.keys(wlt).indexOf("coverage"));

    expect(tk.coverage?.gaps).toHaveLength(2);
    expect(tk.coverage?.gaps.join(" ")).not.toContain("CoinGecko status 404");
    expect(wk.coverage?.gaps).toEqual(wk.coverageSummary.gaps);
  });

  it("extracts API key values from both string and { apiKey } playground events", () => {
    expect(extractSetApiKeyDetail("th_live_abc")).toBe("th_live_abc");
    expect(extractSetApiKeyDetail({ apiKey: " th_live_xyz " })).toBe("th_live_xyz");
    expect(extractSetApiKeyDetail({ apiKey: "   " })).toBeNull();
    expect(extractSetApiKeyDetail(null)).toBeNull();
  });
});
