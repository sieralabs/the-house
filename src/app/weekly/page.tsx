import Link from "next/link";
import { getSnapshot } from "@/lib/server/snapshot";
import { isWalletPnlStatisticalOutlier, positivePnlOutlierThreshold } from "@/lib/analytics";

export const dynamic = "force-dynamic";

function money(value: number | null) {
  return value === null ? "—" : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

export default function WeeklyReportPage() {
  const snapshot = getSnapshot();
  const outlierThreshold = positivePnlOutlierThreshold(snapshot.wallets);
  const winners = snapshot.wallets.filter((wallet) => wallet.tokenCount >= 2 && wallet.realizedPnlUsd !== null && Number.isFinite(wallet.realizedPnlUsd) && wallet.realizedPnlUsd > 0 && !isWalletPnlStatisticalOutlier(wallet, outlierThreshold)).slice(0, 10);
  const gaps = snapshot.coverage?.gaps ?? [];
  return <main className="methodology-page">
    <Link className="back-link" href="/">← Back to dashboard</Link>
    <p className="eyebrow">Weekly evidence report</p>
    <h1>What the snapshot can prove.</h1>
    <p className="methodology-lede">This report is generated from the latest House snapshot. It describes the declared analysis window and never fills missing weeks with invented history.</p>
    <section className="methodology-grid">
      <article><h2>Current window</h2><p className="report-value">{snapshot.analysisWindow}</p><p>Source: <strong>{snapshot.source}</strong>. Generated: <strong>{snapshot.generatedAt ?? "unknown"}</strong>.</p><p>Tokens: <strong>{snapshot.tokens.length}</strong>. Wallets: <strong>{snapshot.wallets.length}</strong>.</p></article>
      <article><h2>Repeat-winner screen</h2>{winners.length ? <ul>{winners.map((wallet) => <li key={wallet.address}><code>{wallet.address}</code> · {wallet.tokenCount} positive tokens · {money(wallet.realizedPnlUsd)}</li>)}</ul> : <p>No wallet currently qualifies for the cross-token screen in this snapshot. The report does not infer a weekly winner from a single-token row.</p>}</article>
      <article><h2>Coverage</h2>{snapshot.coverage ? <dl><div><dt>Target universe</dt><dd>{snapshot.coverage.targetUniverse}</dd></div><div><dt>Validated tokens</dt><dd>{snapshot.coverage.validatedTokenCount}</dd></div><div><dt>Pages fetched</dt><dd>{snapshot.coverage.pagesFetched}</dd></div><div><dt>Status</dt><dd>{snapshot.coverage.complete ? "Complete" : "Partial"}</dd></div></dl> : <p>Coverage metadata is unavailable for this older snapshot.</p>}{gaps.length > 0 && <ul>{gaps.slice(0, 8).map((gap) => <li key={gap}>{gap}</li>)}</ul>}</article>
      <article><h2>Interpretation</h2><p>A weekly comparison requires snapshots from multiple weeks. The current producer stores a bounded point-in-time window, so week-over-week change is shown as unavailable until those snapshots exist.</p><p><Link href="/methodology">Read definitions, sensitivity, and limitations →</Link></p></article>
    </section>
    <footer className="footer"><span>The House · evidence-only reporting</span><Link href="/">Return to The House</Link></footer>
  </main>;
}
