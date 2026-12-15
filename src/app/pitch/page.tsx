import type { Metadata } from "next";
import { SiteNavbar, SiteFooter } from "@/components/SiteChrome";
import { PitchDeckClient } from "@/components/pitch/PitchDeckClient";
import {
  labelCoverage,
  positivePnlOutlierThreshold,
  positiveTokenOutcomeCount,
} from "@/lib/analytics";
import {
  buildPitchSlides,
  type PitchSnapshotStats,
} from "@/lib/pitch-deck-content";
import {
  publicTokens,
  qualifiedRepeatWinnerList,
} from "@/lib/public-api";
import { getSnapshot } from "@/lib/server/snapshot";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "The House — Pitch Deck",
  description:
    "Uniform 10-slide hackathon and investor pitch deck for The House: Solana N >= 3 repeat-winner screening, CoinGecko snapshot + Helius RPC verification, SDK/MCP, OpenAPI/Swagger, and Mainnet USDC billing.",
};

export default function PitchPage() {
  const snapshot = getSnapshot();
  const sourceText =
    snapshot.source === "fixture" ? "Fixture demo" : "CoinGecko snapshot";
  const { qualified, excludedOutliers } = qualifiedRepeatWinnerList(
    snapshot,
    "recurrence",
  );
  const { coverageCounts } = publicTokens(snapshot, {
    search: "",
    page: 1,
    pageSize: 1,
  });
  const topWallet = qualified[0] ?? null;
  const liveStats: PitchSnapshotStats = {
    validatedTokenCount:
      snapshot.coverage?.validatedTokenCount ?? coverageCounts.totalTokens,
    walletsScreened: snapshot.wallets.length,
    qualifiedCount: qualified.length,
    excludedOutliers,
    outlierThresholdUsd: positivePnlOutlierThreshold(snapshot.wallets),
    ohlcvCount: coverageCounts.ohlcvPaths,
    topHoldersCount: coverageCounts.topHolderSnapshots,
    houseSoldCount: coverageCounts.houseSold,
    labelledCount: labelCoverage(snapshot).labelled,
    generatedAt: snapshot.generatedAt,
    source: snapshot.source,
    analysisWindow: snapshot.analysisWindow,
    topWallet: topWallet
      ? {
          rank: 1,
          positiveTokenCount:
            topWallet.positiveTokenCount ??
            positiveTokenOutcomeCount(snapshot, topWallet.address),
          realizedPnlUsd: topWallet.realizedPnlUsd,
        }
      : null,
  };

  return (
    <>
      <SiteNavbar sourceText={sourceText} activePath="/pitch" />
      <main>
        <PitchDeckClient slides={buildPitchSlides(liveStats)} />
      </main>
      <SiteFooter
        sourceText={sourceText}
        analysisWindow={snapshot.analysisWindow}
      />
    </>
  );
}
