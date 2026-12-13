import "../docs/docs.css";
import SdkMcpClient, { type SdkMcpSummary } from "./SdkMcpClient";
import { qualifiedRepeatWinnerList } from "@/lib/public-api";
import { summarizeTopHoldersShare } from "@/lib/format";
import { getSnapshot } from "@/lib/server/snapshot";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "The House — SDK, MCP & Public Read API",
  description:
    "Documentation and interactive API playground for @sieralabsthehouse/sdk, @sieralabsthehouse/mcp, and The House public snapshot endpoints.",
};

export default function SdkMcpPage() {
  const snapshot = getSnapshot();
  const { qualified } = qualifiedRepeatWinnerList(snapshot, "recurrence");
  const usableOhlcv = snapshot.tokens.filter(
    (token) =>
      (token.ohlcv?.length ?? 0) === 1 ||
      (token.ohlcv ?? []).some((point) => point.close > 0),
  ).length;
  const topHolders = snapshot.tokens.filter(
    (token) => (token.topHolders?.length ?? 0) > 0,
  ).length;
  const houseSold = snapshot.tokens.filter(
    (token) =>
      token.houseSoldPercent !== null && token.houseSoldPercent !== undefined,
  ).length;
  const holderShareCount = snapshot.tokens.filter(
    (token) => summarizeTopHoldersShare(token.topHolders) !== null,
  ).length;

  const summary: SdkMcpSummary = {
    source: snapshot.source,
    sourceText:
      snapshot.source === "fixture" ? "Fixture demo" : "CoinGecko snapshot",
    generatedAt: snapshot.generatedAt ?? "unknown",
    analysisWindow: snapshot.analysisWindow,
    tokenCount: snapshot.tokens.length,
    usableOhlcv,
    topHolders,
    houseSold,
    holderShareCount,
    sampleWallet:
      qualified[0]?.address ??
      snapshot.wallets[0]?.address ??
      "92L7sDvAz99hBhB4UMHDoUFbQDpMwry5JmW5eVnRikDR",
  };

  return <SdkMcpClient summary={summary} />;
}
