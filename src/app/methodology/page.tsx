import Link from "next/link";
import { SiteNavbar, SiteFooter } from "@/components/SiteChrome";
import { getSnapshot } from "@/lib/server/snapshot";

export const dynamic = "force-dynamic";

const definitions = [
  [
    "Repeat winner",
    "A wallet with validated positive-PnL observations across at least N distinct token mints in the same snapshot. The dashboard default is N=3. Market-making, MEV, infrastructure, high-frequency automated, and statistically unsupported outlier rows are excluded rather than presented as trader evidence.",
  ],
  [
    "Top-trader profit share",
    "The largest positive realized PnL among covered wallets divided by the sum of positive realized PnL across covered wallets. It is scoped to this snapshot.",
  ],
  [
    "Overlap",
    "The number of distinct token mints observed for both wallets in the same snapshot.",
  ],
  [
    "Concentration",
    "The distribution of wallet-token observation rows by token mint. It describes the covered sample, not market-wide ownership.",
  ],
  [
    "Top-holder share & House-sold",
    "When CoinGecko top-holder share percentages are present, tokens report the combined share held by the recorded top holders (e.g. Top-10 holder share). House-sold percentage appears only when explicitly supplied by the snapshot.",
  ],
];

export default function MethodologyPage() {
  const snapshot = getSnapshot();
  const sourceText = snapshot.source === "fixture" ? "Fixture demo" : "CoinGecko snapshot";

  return (
    <>
      <SiteNavbar sourceText={sourceText} activePath="/methodology" />
      <main className="methodology-page">
        <Link className="back-link" href="/">
          ← Back to dashboard
        </Link>
        <p className="eyebrow">The House methodology</p>
        <h1>Transparent by construction.</h1>
        <p className="methodology-lede">
          Every number is scoped to a versioned server snapshot, its validated
          Solana token universe, its analysis window, and its realized-PnL method.
          Missing evidence stays missing.
        </p>

        <section className="methodology-grid">
          <article>
            <h2>What is measured</h2>
            <dl>
              {definitions.map(([term, detail]) => (
                <div key={term}>
                  <dt>{term}</dt>
                  <dd>{detail}</dd>
                </div>
              ))}
            </dl>
          </article>

          <article>
            <h2>Sensitivity: N = 2 / 3 / 5</h2>
            <p>
              The recurrence screen is evaluated at three thresholds so a small
              snapshot is not presented as one fixed level of confidence.
            </p>
            <div className="sensitivity-table" role="table" aria-label="Sensitivity thresholds">
              <div role="row">
                <strong>N</strong>
                <strong>Interpretation</strong>
              </div>
              <div role="row">
                <span>2</span>
                <span>Broad exploratory recurrence screen</span>
              </div>
              <div role="row">
                <span>3</span>
                <span>Default repeat-winner dashboard view</span>
              </div>
              <div role="row">
                <span>5</span>
                <span>Stricter screen; may return insufficient data</span>
              </div>
            </div>
          </article>

          <article>
            <h2>Data pipeline</h2>
            <p>
              CoinGecko Onchain supplies the Solana pool and token universe,
              top-trader observations, market context, and bounded holder/OHLCV
              enrichment across the validated token universe. The server validates
              fields, normalizes token mints, deduplicates repeated mints, and
              publishes an atomic JSON snapshot.
            </p>
            <p>
              The browser receives the published snapshot only. The CoinGecko
              credential stays on the VPS and is never sent to the browser or CI.
            </p>
          </article>

          <article>
            <h2>Coverage and freshness</h2>
            <p>
              The live target is 300 validated token mints over a 30-day analysis
              window. The dashboard shows validated tokens, candidate count, pages
              fetched, freshness, and declared gaps.
            </p>
            <p>
              A partial snapshot remains visible with its gaps. It is not padded
              with invented tokens, wallet identities, PnL, or history.
            </p>
          </article>

          <article>
            <h2>Wallet check</h2>
            <p>
              The wallet checker validates a canonical base58 Solana address and
              reads matching evidence from the snapshot. It can use an optional
              wallet signMessage flow, but it never requests a transaction or
              private key.
            </p>
            <p>
              A verdict is deterministic: qualified, not qualified, or insufficient
              data. The last state is used when the snapshot lacks complete
              user-versus-House observations.
            </p>
          </article>

          <article>
            <h2>Known limitations</h2>
            <ul>
              <li>Coverage is limited to the declared token and wallet universe.</li>
              <li>Realized PnL depends on CoinGecko beta trade reconstruction and USD quote fields.</li>
              <li>Top-trader responses are selection-biased, so The House does not claim a wallet win rate from them.</li>
              <li>Different token mints can share a symbol or name; The House treats the mint as the identity.</li>
              <li>OHLCV, holder data, labels, and wallet enrichment can be unavailable.</li>
              <li>Wallet addresses are not identity claims, recommendations, or copy-trading signals.</li>
              <li>Fixture mode is labelled and never presented as live analytics.</li>
            </ul>
          </article>
        </section>

        <section className="methodology-grid business-methodology">
          <article>
            <p className="eyebrow">Business model</p>
            <h2>Free proof, paid research depth.</h2>
            <p>
              The public snapshot is the acquisition layer. Research teams, token
              communities, analysts, and small funds pay for recurring evidence
              reports, longer snapshot history, exports, saved wallet comparisons,
              and team workspaces.
            </p>
            <p>
              Distribution starts with public weekly reports, shareable wallet
              result cards, community research posts, and analyst partnerships.
              The recurring value is refreshed evidence, not an execution signal.
            </p>
          </article>

          <article>
            <p className="eyebrow">Pro watchlist · Team workspace</p>
            <h2>$49 / month</h2>
            <p>
              Optional multi-seat team workspace package with 90-day snapshot
              archive, CSV exports, and saved wallet comparisons.
            </p>
            <p>
              Developer &amp; single-operator API access starts at{" "}
              <strong>0 / 10 / 50 USDC</strong> (Explorer 0 USDC, 14-day Pro
              Trial, Pro API 10 USDC, Institutional 50 USDC).{" "}
              <Link href="/pricing">View API &amp; USDC tiers →</Link>
            </p>
          </article>
        </section>

        <section className="methodology-grid">
          <article>
            <h2>Endpoint attribution</h2>
            <p>
              <strong>Snapshot:</strong> the server-side loader provides wallets,
              tokens, evidence, freshness, coverage, and provenance.
            </p>
            <p>
              <strong>CoinGecko:</strong> supplies the on-chain token/trader and
              market fields used by the snapshot. It does not prove an identity
              or total market profit.
            </p>
            <p>
              <strong>Wallet check:</strong> <code>POST /api/wallet/check</code>{" "}
              validates the address and returns matching snapshot evidence only.
            </p>
          </article>

          <article>
            <h2>How to read a result</h2>
            <p>
              Always read the source, analysis window, validated coverage, and
              declared gaps beside a result. A repeat-winner card describes
              recurrence inside that snapshot, not the entire Solana market.
            </p>
            <p>
              Every published snapshot is versioned by its generated timestamp.
              The monitor rejects missing, malformed, stale, empty, or unavailable
              data.
            </p>
          </article>
        </section>

        <SiteFooter sourceText={sourceText} analysisWindow={snapshot.analysisWindow} />
      </main>
    </>
  );
}
