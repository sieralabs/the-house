import Link from "next/link";
import { SiteNavbar, SiteFooter } from "@/components/SiteChrome";
import { getSnapshot } from "@/lib/server/snapshot";
import { qualifiedRepeatWinnerList } from "@/lib/public-api";
import {
  positivePnlOutlierThreshold,
  positiveTokenOutcomeCount,
} from "@/lib/analytics";
import { summarizeCoverageGaps } from "@/lib/weekly";
import {
  formatRealizedUsd,
  formatUtcTimestamp,
  shortSolanaAddress,
} from "@/lib/format";

export const dynamic = "force-dynamic";

function money(value: number | null) {
  return formatRealizedUsd(value);
}

export default function WeeklyReportPage() {
  const snapshot = getSnapshot();
  const sourceText =
    snapshot.source === "fixture" ? "Fixture demo" : "CoinGecko snapshot";

  const positiveTokenCount = (address: string, stored?: number) =>
    stored ?? positiveTokenOutcomeCount(snapshot, address);

  const { qualified: repeatWinners, excludedOutliers } = qualifiedRepeatWinnerList(
    snapshot,
    "pnl",
  );
  const outlierThreshold = positivePnlOutlierThreshold(snapshot.wallets);
  const outlierThresholdDetail =
    outlierThreshold !== null
      ? `${excludedOutliers.toLocaleString("en-US")} wallets above ${formatRealizedUsd(outlierThreshold)} (Q3 + 3×IQR) withheld`
      : "Unavailable (fewer than 8 positive realized PnL wallets)";
  const winners = repeatWinners.slice(0, 10);

  const gaps = summarizeCoverageGaps(snapshot.coverage?.gaps ?? []);

  return (
    <>
      <SiteNavbar sourceText={sourceText} activePath="/weekly" />
      <main className="methodology-page">
        <Link className="back-link" href="/">
          ← Back to dashboard
        </Link>
        <p className="eyebrow">Weekly evidence report</p>
        <h1>What the snapshot can prove.</h1>
        <p className="methodology-lede">
          This report is generated from the latest House snapshot. It describes
          the declared analysis window and never fills missing weeks with
          invented history.
        </p>

        <section className="methodology-grid weekly-grid">
          <article>
            <h2>Current window</h2>
            <dl>
              <div>
                <dt>Analysis window</dt>
                <dd className="report-value-inline">{snapshot.analysisWindow}</dd>
              </div>
              <div>
                <dt>Source</dt>
                <dd>{sourceText}</dd>
              </div>
              <div>
                <dt>Generated</dt>
                <dd>
                  {snapshot.generatedAt ? (
                    <time dateTime={snapshot.generatedAt}>
                      {formatUtcTimestamp(snapshot.generatedAt)}
                    </time>
                  ) : (
                    "Unknown"
                  )}
                </dd>
              </div>
              <div>
                <dt>Tokens screened</dt>
                <dd>{snapshot.tokens.length.toLocaleString("en-US")}</dd>
              </div>
              <div>
                <dt>Wallets screened</dt>
                <dd>{snapshot.wallets.length.toLocaleString("en-US")}</dd>
              </div>
              <div>
                <dt>Qualified repeat winners (N ≥ 3)</dt>
                <dd>
                  {repeatWinners.length.toLocaleString("en-US")} wallets (
                  {excludedOutliers.toLocaleString("en-US")} statistical outliers
                  withheld)
                </dd>
              </div>
            </dl>
          </article>

          <article>
            <h2>Interpretation &amp; bounds</h2>
            <p>
              A weekly comparison requires snapshots from multiple weeks. The
              current producer stores a bounded point-in-time window, so
              week-over-week change is shown as unavailable until those snapshots
              exist.
            </p>
            <dl>
              <div>
                <dt>Multi-week delta</dt>
                <dd>Unavailable (single point-in-time snapshot)</dd>
              </div>
              <div>
                <dt>Screen threshold</dt>
                <dd>≥ 3 positive tokens &amp; non-outlier realized PnL (matches Watchlist #1)</dd>
              </div>
              <div>
                <dt>Outlier threshold</dt>
                <dd>{outlierThresholdDetail}</dd>
              </div>
              <div>
                <dt>Win-rate inference</dt>
                <dd>Disabled on aggregate CoinGecko rows (click wallet for RPC)</dd>
              </div>
            </dl>
            <div className="weekly-card-foot">
              <Link href="/methodology">
                Read definitions, sensitivity &amp; limits{"\u00A0"}→
              </Link>
            </div>
          </article>

          <article>
            <h2>Repeat-winner screen (N ≥ 3 · by realized PnL)</h2>
            {winners.length ? (
              <div className="weekly-winner-list">
                {winners.map((wallet, idx) => {
                  const posTokens = positiveTokenCount(
                    wallet.address,
                    wallet.positiveTokenCount,
                  );
                  return (
                    <Link
                      key={wallet.address}
                      href={`/wallet/${encodeURIComponent(wallet.address)}`}
                      className="weekly-winner-row"
                      title={wallet.address}
                    >
                      <span className="ws-rank">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <code className="weekly-winner-addr">
                        {shortSolanaAddress(wallet.address)}
                      </code>
                      <span className="weekly-winner-meta">
                        {posTokens.toLocaleString("en-US")} positive token
                        {posTokens === 1 ? "" : "s"}
                      </span>
                      <strong className="weekly-winner-pnl">
                        {money(wallet.realizedPnlUsd)}
                      </strong>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p>
                No wallet currently qualifies for the cross-token screen in this
                snapshot. The report does not infer a weekly winner from a
                single-token row.
              </p>
            )}
          </article>

          <article>
            <h2>Coverage</h2>
            {snapshot.coverage ? (
              <dl>
                <div>
                  <dt>Target universe</dt>
                  <dd>{snapshot.coverage.targetUniverse.toLocaleString("en-US")}</dd>
                </div>
                <div>
                  <dt>Validated tokens</dt>
                  <dd>{snapshot.coverage.validatedTokenCount.toLocaleString("en-US")}</dd>
                </div>
                <div>
                  <dt>Pages fetched</dt>
                  <dd>{snapshot.coverage.pagesFetched.toLocaleString("en-US")}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>{snapshot.coverage.complete ? "Complete" : "Partial"}</dd>
                </div>
              </dl>
            ) : (
              <p>Coverage metadata is unavailable for this older snapshot.</p>
            )}
            {gaps.length > 0 && (
              <ul>
                {gaps.map((gap) => (
                  <li key={gap}>{gap}</li>
                ))}
              </ul>
            )}
            <div className="weekly-card-foot">
              <Link href="/docs">
                Inspect full coverage boundaries in Docs{"\u00A0"}→
              </Link>
            </div>
          </article>
        </section>

        <SiteFooter sourceText={sourceText} analysisWindow={snapshot.analysisWindow} />
      </main>
    </>
  );
}
