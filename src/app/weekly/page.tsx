import Link from "next/link";
import { getSnapshot } from "@/lib/server/snapshot";
import { isWalletPnlStatisticalOutlier, positivePnlOutlierThreshold } from "@/lib/analytics";

export const dynamic = "force-dynamic";


function humanCoverageGap(gap: string) {
  const separator = gap.indexOf(": ");
  const detail = (separator === -1 ? gap : gap.slice(separator + 2)).trim().toLowerCase();
  const tokenPrefix = separator === -1 ? "" : `${gap.slice(0, separator)}: `;
  if (detail === "invalid_pool_id") return `${tokenPrefix}One provider pool identifier was invalid, so that market was omitted from coverage.`;
  if (detail === "pool_history_unavailable") return `${tokenPrefix}Provider pool history is unavailable for part of the covered market.`;
  if (/top-trader fetch failed/i.test(detail)) {
    const token = gap.split(": ")[0];
    return `${token}: provider top-trader evidence is unavailable; affected wallets were not inferred.`;
  }
  if (/no top-trader rows/i.test(detail)) {
    const token = gap.split(": ")[0];
    return `${token}: no trader rows passed validation; this token has partial wallet coverage.`;
  }
  if (/top-holder snapshot unavailable/i.test(detail)) {
    const token = gap.split(": ")[0];
    return `${token}: top-holder evidence is unavailable from the provider.`;
  }
  if (/OHLCV endpoint unavailable/i.test(detail)) {
    const token = gap.split(": ")[0];
    return `${token}: OHLCV market history is unavailable from the provider.`;
  }
  if (separator === -1) return gap.replaceAll("_", " ");
  return `${gap.slice(0, separator + 2)}${gap.slice(separator + 2).replaceAll("_", " ")}`;
}

function money(value: number | null) {
  return value === null ? "—" : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

export default function WeeklyReportPage() {
  const snapshot = getSnapshot();
  const outlierThreshold = positivePnlOutlierThreshold(snapshot.wallets);
  const positiveTokenCount = (address: string, stored?: number) => stored ?? new Set(snapshot.walletEvidence.find((entry) => entry.address === address)?.observations.filter((observation) => observation.repeatWinnerPnlUsd !== null && observation.repeatWinnerPnlUsd > 0).map((observation) => observation.tokenId) ?? []).size;
  const winners = snapshot.wallets.filter((wallet) => positiveTokenCount(wallet.address, wallet.positiveTokenCount) >= 2 && wallet.realizedPnlUsd !== null && Number.isFinite(wallet.realizedPnlUsd) && wallet.realizedPnlUsd > 0 && !isWalletPnlStatisticalOutlier(wallet, outlierThreshold)).slice(0, 10);
  const gaps = snapshot.coverage?.gaps ?? [];
  return <main className="methodology-page">
    <Link className="back-link" href="/">← Back to dashboard</Link>
    <p className="eyebrow">Weekly evidence report</p>
    <h1>What the snapshot can prove.</h1>
    <p className="methodology-lede">This report is generated from the latest House snapshot. It describes the declared analysis window and never fills missing weeks with invented history.</p>
    <section className="methodology-grid">
      <article><h2>Current window</h2><p className="report-value">{snapshot.analysisWindow}</p><p>Source: <strong>{snapshot.source}</strong>. Generated: <strong>{snapshot.generatedAt ?? "unknown"}</strong>.</p><p>Tokens: <strong>{snapshot.tokens.length}</strong>. Wallets: <strong>{snapshot.wallets.length}</strong>.</p></article>
      <article><h2>Repeat-winner screen</h2>{winners.length ? <ul>{winners.map((wallet) => <li key={wallet.address}><code>{wallet.address}</code> · {positiveTokenCount(wallet.address, wallet.positiveTokenCount)} positive tokens · {money(wallet.realizedPnlUsd)}</li>)}</ul> : <p>No wallet currently qualifies for the cross-token screen in this snapshot. The report does not infer a weekly winner from a single-token row.</p>}</article>
      <article><h2>Coverage</h2>{snapshot.coverage ? <dl><div><dt>Target universe</dt><dd>{snapshot.coverage.targetUniverse}</dd></div><div><dt>Validated tokens</dt><dd>{snapshot.coverage.validatedTokenCount}</dd></div><div><dt>Pages fetched</dt><dd>{snapshot.coverage.pagesFetched}</dd></div><div><dt>Status</dt><dd>{snapshot.coverage.complete ? "Complete" : "Partial"}</dd></div></dl> : <p>Coverage metadata is unavailable for this older snapshot.</p>}{gaps.length > 0 && <ul>{gaps.slice(0, 8).map((gap) => <li key={gap}>{humanCoverageGap(gap)}</li>)}</ul>}</article>
      <article><h2>Interpretation</h2><p>A weekly comparison requires snapshots from multiple weeks. The current producer stores a bounded point-in-time window, so week-over-week change is shown as unavailable until those snapshots exist.</p><p><Link href="/methodology">Read definitions, sensitivity, and limitations →</Link></p></article>
    </section>
    <footer className="footer"><span>The House · evidence-only reporting</span><a href="https://github.com/sieralabs/the-house" rel="noreferrer" target="_blank">GitHub repository</a><Link href="/">Return to The House</Link></footer>
  </main>;
}
