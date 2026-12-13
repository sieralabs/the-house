import "./docs.css";
import DocsClient, { type DocsSnapshotSummary } from "./DocsClient";
import { qualifiedRepeatWinnerList } from "@/lib/public-api";
import { summarizeTopHoldersShare } from "@/lib/format";
import { getSnapshot } from "@/lib/server/snapshot";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "The House — Documentation & OpenAPI Reference",
  description:
    "GitBook-style technical documentation for The House: repeat-winner screening, live Solana RPC checks, SDK/MCP packages, USDC API billing, and OpenAPI/Swagger.",
};

export default function DocsPage() {
  const snapshot = getSnapshot();
  const { qualified, excludedOutliers } = qualifiedRepeatWinnerList(
    snapshot,
    "recurrence",
  );
  const ohlcvCount = snapshot.tokens.filter(
    (token) =>
      (token.ohlcv?.length ?? 0) === 1 ||
      (token.ohlcv ?? []).some((point) => point.close > 0),
  ).length;
  const topHoldersCount = snapshot.tokens.filter(
    (token) => (token.topHolders?.length ?? 0) > 0,
  ).length;
  const houseSoldCount = snapshot.tokens.filter(
    (token) =>
      token.houseSoldPercent !== null && token.houseSoldPercent !== undefined,
  ).length;
  const holderShareCount = snapshot.tokens.filter(
    (token) => summarizeTopHoldersShare(token.topHolders) !== null,
  ).length;

  const summary: DocsSnapshotSummary = {
    source: snapshot.source,
    sourceText:
      snapshot.source === "fixture" ? "Fixture demo" : "CoinGecko snapshot",
    generatedAt: snapshot.generatedAt ?? "unknown",
    analysisWindow: snapshot.analysisWindow,
    walletCount: snapshot.wallets.length,
    qualifiedCount: qualified.length,
    excludedOutliers,
    tokenCount: snapshot.tokens.length,
    ohlcvCount,
    topHoldersCount,
    houseSoldCount,
    holderShareCount,
    sampleWallet:
      qualified[0]?.address ??
      snapshot.wallets[0]?.address ??
      "92L7sDvAz99hBhB4UMHDoUFbQDpMwry5JmW5eVnRikDR",
    sampleTokenId: snapshot.tokens[0]?.id ?? "pump",
  };

  return <DocsClient summary={summary} />;
}
