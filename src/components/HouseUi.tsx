import Link from "next/link";
import type { HouseSnapshot, WalletSnapshot } from "@/lib/contracts";
import type { ViewState, WalletVerdictSnapshot } from "@/lib/ui";
import { SiteNavbar, SiteFooter } from "@/components/SiteChrome";
import { HeroSection } from "@/components/HeroSection";
import { InvestigationWorkspace } from "@/components/InvestigationWorkspace";
import { TokenDirectory } from "@/components/TokenDirectory";
import { ConcentrationBreakdown } from "@/components/ConcentrationBreakdown";
import { WalletCheck } from "@/components/WalletCheck";
import { ApiPlayground } from "@/components/ApiPlayground";
import { PricingSection } from "@/components/PricingSection";
import {
  concentrationDistribution,
  labelCoverage,
  overlapEdges,
  topTraderProfitShare,
} from "@/lib/analytics";
import { formatRealizedUsd, summarizeTopHoldersShare } from "@/lib/format";
import { qualifiedRepeatWinnerList } from "@/lib/public-api";

const numberFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

function formatNumber(value: number | null, suffix = "") {
  return value === null || !Number.isFinite(value)
    ? "—"
    : `${numberFormatter.format(value)}${suffix}`;
}

function formatUsd(value: number | null) {
  return formatRealizedUsd(value);
}

function shortAddress(address: string | null) {
  return address ? `${address.slice(0, 4)}…${address.slice(-4)}` : "Wallet not selected";
}

function sourceLabel(source: HouseSnapshot["source"]) {
  return source === "fixture" ? "Fixture demo" : "CoinGecko snapshot";
}

function snapshotDate(value: string | null) {
  if (!value) return "Not connected";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-US", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

export function StateMessage({
  state,
  title,
  detail,
}: {
  state: ViewState;
  title: string;
  detail: string;
}) {
  return (
    <div
      className={`state-message state-${state}`}
      role={state === "error" ? "alert" : undefined}
    >
      <span className="state-dot" aria-hidden="true" />
      <div>
        <strong>{title}</strong>
        <p>{detail}</p>
      </div>
    </div>
  );
}

export function MetricCard({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <article className="metric-card">
      <p className="label">{label}</p>
      <p className="metric-value">{value}</p>
      <p className="metric-note">{note}</p>
    </article>
  );
}

export function WalletRow({
  wallet,
  displayRank,
  positiveTokenCount,
  source,
}: {
  wallet: WalletSnapshot;
  displayRank?: number;
  positiveTokenCount?: number;
  source?: HouseSnapshot["source"];
}) {
  const winRate = source === "fixture" ? wallet.winRatePercent : null;
  const count = positiveTokenCount ?? wallet.positiveTokenCount ?? wallet.tokenCount;
  return (
    <Link className="wallet-row" href={`/wallet/${encodeURIComponent(wallet.address)}`}>
      <span className="rank">{String(displayRank ?? wallet.rank).padStart(2, "0")}</span>
      <span className="wallet-address">
        <strong>{shortAddress(wallet.address)}</strong>
        <small>
          {count} positive token{count === 1 ? "" : "s"}
        </small>
      </span>
      <span className="wallet-winrate">
        {formatNumber(winRate, "%")}
        <small>{winRate === null ? "win rate unavailable" : "fixture win rate"}</small>
      </span>
      <span className="wallet-pnl">
        {formatUsd(wallet.realizedPnlUsd)}
        <small>observed aggregate PnL</small>
      </span>
    </Link>
  );
}

export function WalletVerdictCard({ snapshot }: { snapshot: WalletVerdictSnapshot }) {
  const isReady = snapshot.status === "ready" && snapshot.address;
  const isTrackedPeerOnly =
    Boolean(isReady) && snapshot.verdict === "insufficient-data";
  const hasWatchlistRank =
    snapshot.watchlistRank !== null &&
    snapshot.watchlistRank !== undefined &&
    !snapshot.dataQualityNote;
  const primaryQualifiedRank = snapshot.pnlRank ?? snapshot.watchlistRank ?? null;
  const resolvedSourceLabel =
    snapshot.source === "fixture" ? "Fixture demo" : "CoinGecko snapshot";
  return (
    <article className="verdict-card" aria-labelledby="verdict-title">
      <div className="verdict-topline">
        <p className="eyebrow">
          {hasWatchlistRank && primaryQualifiedRank !== null
            ? `Wallet verdict · N ≥ 3 PnL #${primaryQualifiedRank}`
            : "Wallet verdict"}
        </p>
        {snapshot.verdict !== "insufficient-data" && !snapshot.dataQualityNote ? (
          <span className="share-chip">Shareable card</span>
        ) : hasWatchlistRank ? (
          <span className="share-chip">Qualified repeat winner</span>
        ) : null}
      </div>
      <h1 id="verdict-title">
        {snapshot.verdict === "qualified-exit-liquidity"
          ? "Qualified exit-liquidity pattern"
          : snapshot.verdict === "not-qualified"
            ? "Not qualified"
            : hasWatchlistRank
              ? "Qualified repeat-winner wallet"
              : isTrackedPeerOnly
                ? "Observed top-trader wallet"
                : snapshot.verdict === "insufficient-data"
                  ? "Insufficient data"
                  : isReady
                    ? "A wallet worth watching"
                    : "Wallet verdict unavailable"}
      </h1>
      <p className="verdict-address">{shortAddress(snapshot.address)}</p>
      {isTrackedPeerOnly ? (
        <p className="detail-lede">
          {hasWatchlistRank ? (
            <>
              Ranked{" "}
              <strong>#{primaryQualifiedRank}</strong> by qualified realized PnL
              {snapshot.watchlistRank ? ` (recurrence #${snapshot.watchlistRank})` : ""}
              {" "}among{" "}
              {snapshot.totalQualified
                ? `${numberFormatter.format(snapshot.totalQualified)} qualified N ≥ 3 wallets`
                : "N ≥ 3 repeat winners"}{" "}
              across {formatNumber(snapshot.tokenCount)} snapshot token
              {snapshot.tokenCount === 1 ? "" : "s"} with{" "}
              {formatUsd(snapshot.realizedPnlUsd)} observed realized PnL
              {snapshot.rank && snapshot.totalWallets
                ? ` (raw PnL rank #${numberFormatter.format(snapshot.rank)} of ${numberFormatter.format(snapshot.totalWallets)} total records — rows ahead hold only 1–2 tokens or ${snapshot.excludedOutliers ?? 0} statistical outliers excluded)`
                : ""}
              . CoinGecko aggregate rows do not pair counterparty losses, so use
              the on-demand Solana RPC check below to verify multi-swap win rate.
            </>
          ) : (
            <>
              Recorded across {formatNumber(snapshot.tokenCount)} snapshot token
              {snapshot.tokenCount === 1 ? "" : "s"} with{" "}
              {formatUsd(snapshot.realizedPnlUsd)} observed realized PnL
              {snapshot.rank && snapshot.totalWallets
                ? ` (ranked #${numberFormatter.format(snapshot.rank)} of ${numberFormatter.format(snapshot.totalWallets)} screened wallets)`
                : ""}
              . Counterparty user-loss pairing is not recorded in CoinGecko
              aggregate rows — use the Solana RPC check below for live swap history.
            </>
          )}
        </p>
      ) : (
        snapshot.reason && <p className="detail-lede">{snapshot.reason}</p>
      )}
      {snapshot.dataQualityNote && (
        <StateMessage state="empty" title="Outlier withheld" detail={snapshot.dataQualityNote} />
      )}
      {isReady ? (
        <div className="verdict-grid">
          <div>
            <span>Realized PnL</span>
            <strong>{formatUsd(snapshot.realizedPnlUsd)}</strong>
            <small>30d snapshot aggregate</small>
          </div>
          <div>
            {snapshot.winRatePercent !== null || !snapshot.rank ? (
              <>
                <span>Win rate</span>
                <strong>{formatNumber(snapshot.winRatePercent, "%")}</strong>
                <small>Fixture outcome denominator</small>
              </>
            ) : hasWatchlistRank && primaryQualifiedRank !== null ? (
              <>
                <span>Qualified PnL rank</span>
                <strong>#{numberFormatter.format(primaryQualifiedRank)}</strong>
                <small>
                  of{" "}
                  {snapshot.totalQualified
                    ? `${numberFormatter.format(snapshot.totalQualified)} qualified (N ≥ 3)`
                    : "qualified"}{" "}
                  {snapshot.watchlistRank ? `· rec #${numberFormatter.format(snapshot.watchlistRank)} ` : ""}
                  · raw #{numberFormatter.format(snapshot.rank)}/
                  {snapshot.totalWallets
                    ? numberFormatter.format(snapshot.totalWallets)
                    : ""}
                </small>
              </>
            ) : (
              <>
                <span>Snapshot rank</span>
                <strong>#{numberFormatter.format(snapshot.rank)}</strong>
                <small>
                  {snapshot.totalWallets
                    ? `of ${numberFormatter.format(snapshot.totalWallets)} screened (N < 3)`
                    : "Raw aggregate PnL rank"}
                </small>
              </>
            )}
          </div>
          <div>
            <span>Tokens tracked</span>
            <strong>{formatNumber(snapshot.tokenCount)}</strong>
            <small>Distinct validated mints</small>
          </div>
        </div>
      ) : (
        <StateMessage
          state="empty"
          title="No wallet snapshot"
          detail="This card stays data-bound. Connect a typed snapshot to render a verdict; no signing or inference happens here."
        />
      )}
      <p className="card-footnote">The House · {resolvedSourceLabel}</p>
    </article>
  );
}

function Step({
  number,
  title,
  detail,
}: {
  number: string;
  title: string;
  detail: string;
}) {
  return (
    <article className="step-card">
      <span className="step-number">{number}</span>
      <h3>{title}</h3>
      <p>{detail}</p>
    </article>
  );
}

export function Dashboard({
  snapshot,
  tokenLogos = {},
}: {
  snapshot: HouseSnapshot;
  tokenLogos?: Record<string, string>;
}) {
  const hasData = snapshot.wallets.length > 0 || snapshot.tokens.length > 0;

  const evidencePositiveCounts = new Map(
    snapshot.walletEvidence.map((entry) => [
      entry.address,
      new Set(
        entry.observations
          .filter(
            (observation) =>
              observation.repeatWinnerPnlUsd !== null && observation.repeatWinnerPnlUsd > 0,
          )
          .map((observation) => observation.tokenId),
      ).size,
    ]),
  );

  const positiveTokenCount = (wallet: WalletSnapshot) =>
    wallet.positiveTokenCount ?? evidencePositiveCounts.get(wallet.address) ?? 0;

  const { qualified: byRecurrence, excludedOutliers } = qualifiedRepeatWinnerList(
    snapshot,
    "recurrence",
  );
  const { qualified: byPnl } = qualifiedRepeatWinnerList(snapshot, "pnl");
  const topWallets = byRecurrence.slice(0, 12);
  const defaultTopWallet = byPnl[0] ?? byRecurrence[0] ?? null;

  const watchlistItems = topWallets.map((wallet, idx) => ({
    address: wallet.address,
    rank: idx + 1,
    positiveTokenCount: positiveTokenCount(wallet),
    realizedPnlUsd: wallet.realizedPnlUsd,
    winRatePercent: wallet.winRatePercent,
  }));
  const watchlistByPnl = byPnl.slice(0, 12).map((wallet, idx) => ({
    address: wallet.address,
    rank: idx + 1,
    positiveTokenCount: positiveTokenCount(wallet),
    realizedPnlUsd: wallet.realizedPnlUsd,
    winRatePercent: wallet.winRatePercent,
  }));

  const evidenceByToken = new Map<string, number>();
  for (const wallet of snapshot.walletEvidence) {
    for (const observation of wallet.observations) {
      evidenceByToken.set(
        observation.tokenId,
        (evidenceByToken.get(observation.tokenId) ?? 0) + 1,
      );
    }
  }

  const source = sourceLabel(snapshot.source);
  const updated = snapshotDate(snapshot.generatedAt);
  const share = topTraderProfitShare(snapshot);
  const edges = overlapEdges(snapshot);
  const distribution = concentrationDistribution(snapshot);
  const coverage = labelCoverage(snapshot);

  const usableOhlcv = (token: (typeof snapshot.tokens)[number]) => {
    const points = token.ohlcv ?? [];
    return points.length === 1 || points.some((point) => point.close > 0);
  };
  const ohlcvCoverage = snapshot.tokens.filter(usableOhlcv).length;
  const topHolderCoverage = snapshot.tokens.filter(
    (token) => (token.topHolders?.length ?? 0) > 0,
  ).length;
  const houseSoldCoverage = snapshot.tokens.filter(
    (token) => token.houseSoldPercent !== null && token.houseSoldPercent !== undefined,
  ).length;
  const holderShareCoverage = snapshot.tokens.filter(
    (token) => summarizeTopHoldersShare(token.topHolders) !== null,
  ).length;

  const directoryTokens = snapshot.tokens.map((token) => {
    const rawChange = token.priceChange24hPercent;
    const priceChangeOutlier =
      rawChange !== null && Number.isFinite(rawChange) && Math.abs(rawChange) > 1000;
    const holderSummary = summarizeTopHoldersShare(token.topHolders);
    return {
      id: token.id,
      symbol: token.symbol,
      name: token.name,
      mint: token.mint,
      logoUrl: token.mint ? (tokenLogos[token.mint] ?? null) : null,
      priceUsd: token.priceUsd,
      priceChange24hPercent:
        rawChange === null || !Number.isFinite(rawChange)
          ? null
          : Math.max(-1000, Math.min(1000, rawChange)),
      priceChangeOutlier,
      houseSoldPercent: token.houseSoldPercent,
      holderSharePercent: holderSummary?.totalPercent ?? null,
      holderShareCount: holderSummary?.count ?? 0,
      ohlcvPointCount: token.ohlcv?.length ?? 0,
      evidenceCount: evidenceByToken.get(token.id) ?? 0,
    };
  });

  const distributionBars = distribution.map(({ token, count }) => ({
    id: token.id,
    symbol: token.symbol,
    mint: token.mint ?? null,
    count,
  }));

  return (
    <>
      <SiteNavbar sourceText={source} isHome activePath="/" />
      <main className="page-shell">
        <HeroSection
          sourceLabel={source}
          analysisWindow={snapshot.analysisWindow}
          updatedLabel={updated}
          walletsScreened={snapshot.wallets.length}
          sampleAddress={
            defaultTopWallet?.address ??
            (snapshot.source === "fixture" ? "11111111111111111111111111111111" : null)
          }
          proofWallet={
            defaultTopWallet
              ? {
                  address: defaultTopWallet.address,
                  positiveTokenCount: positiveTokenCount(defaultTopWallet),
                  realizedPnlUsd: defaultTopWallet.realizedPnlUsd,
                }
              : null
          }
          qualifiedCount={byRecurrence.length}
          excludedOutliers={excludedOutliers}
          tokensCompared={snapshot.tokens.length}
        />

        {!hasData && (
          <StateMessage
            state="empty"
            title="Snapshot is ready for data"
            detail="The checked-in fixture has no wallet or token observations yet. The workspace will not invent analytics while the pipeline is disconnected."
          />
        )}

        <InvestigationWorkspace
          source={snapshot.source}
          sourceLabel={source}
          analysisWindow={snapshot.analysisWindow}
          updatedLabel={updated}
          watchlist={watchlistItems}
          watchlistByPnl={watchlistByPnl}
          totalQualified={byRecurrence.length}
          edges={edges}
          distribution={distribution.map(({ token, count }) => ({
            id: token.id,
            symbol: token.symbol,
            count,
          }))}
          walletsScreened={snapshot.wallets.length}
          tokensCompared={snapshot.tokens.length}
          topTraderShareLabel={share.value === null ? "Insufficient data" : share.label}
          coverageNumerator={snapshot.coverage?.validatedTokenCount ?? null}
          coverageDenominator={snapshot.coverage?.targetUniverse ?? null}
          coverageComplete={Boolean(snapshot.coverage?.complete)}
          excludedOutliers={excludedOutliers}
        />

        {/* 3-Step Investigation Guide */}
        <section className="section-block" id="how-it-works" aria-labelledby="how-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">A three-minute investigation</p>
              <h2 id="how-title">From pattern to personal answer.</h2>
            </div>
            <span className="section-meta">Paste: no signature · Connect: message only</span>
          </div>
          <div className="steps-grid">
            <Step
              number="01"
              title="Find the pattern"
              detail="Start with the repeat-winner watchlist inside the workspace. Wallets are ranked across distinct validated tokens in the stated snapshot."
            />
            <Step
              number="02"
              title="Open the evidence"
              detail="Inspect overlap edges, token observations, realized PnL, and coverage bounds. Missing fields stay explicitly marked as unavailable."
            />
            <Step
              number="03"
              title="Check your wallet"
              detail="Paste any canonical Solana address below. The read-only check compares recorded losses against repeat-winner PnL only when evidence exists."
            />
          </div>
        </section>

        {/* Read-Only Wallet Evidence Trace */}
        <section className="wallet-check-shell" id="wallet-check">
          <WalletCheck
            sampleAddresses={
              topWallets.length > 0
                ? topWallets.slice(0, 3).map((w) => w.address)
                : ["11111111111111111111111111111111"]
            }
          />
        </section>

        {/* Cross-Token Overlap Table & Balanced Concentration Breakdown */}
        <section className="section-block" aria-labelledby="matrix-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Deep-dive analytics</p>
              <h2 id="matrix-title">Cross-token recurrence &amp; concentration.</h2>
            </div>
            <span className="section-meta">Bounded to current snapshot</span>
          </div>

          <div className="analytics-grid">
            <article className="analytics-panel">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Cross-token recurrence</p>
                  <h3>Top wallet-to-wallet overlaps</h3>
                </div>
                <span className="section-meta">Shared mints</span>
              </div>
              <p className="section-lede">
                Each edge connects two qualified repeat winners sharing validated
                token observations in this window.
              </p>
              {edges.length > 0 ? (
                <div className="network-edge-list">
                  {edges.slice(0, 12).map((edge) => (
                    <div className="network-edge" key={`${edge.left}-${edge.right}`}>
                      <Link href={`/wallet/${encodeURIComponent(edge.left)}`}>
                        {shortAddress(edge.left)}
                      </Link>
                      <b>{edge.overlap}</b>
                      <Link href={`/wallet/${encodeURIComponent(edge.right)}`}>
                        {shortAddress(edge.right)}
                      </Link>
                    </div>
                  ))}
                </div>
              ) : (
                <StateMessage
                  state="empty"
                  title="No overlap network yet"
                  detail="At least two qualified wallet evidence rows sharing a token are required."
                />
              )}
            </article>

            <article className="analytics-panel">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Distribution</p>
                  <h3>Qualified token concentration</h3>
                </div>
                <span className="section-meta">
                  {distributionBars.length.toLocaleString("en-US")} tokens · 20/page
                </span>
              </div>
              <p className="section-lede">
                Frequency of qualified repeat-winner rows by token mint, with
                every symbol paired with its 4-character mint prefix.
              </p>
              {distributionBars.length > 0 ? (
                <ConcentrationBreakdown
                  rows={distributionBars}
                  labelledCount={coverage.labelled}
                  unlabelledCount={coverage.unlabelled}
                />
              ) : (
                <StateMessage
                  state="empty"
                  title="No concentration data"
                  detail="Qualified repeat-winner observations are needed to show distribution."
                />
              )}
            </article>
          </div>
        </section>

        {/* Clean Token Context Grid */}
        <section className="section-block" id="tokens" aria-labelledby="tokens-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Step 02 · Open the evidence</p>
              <h2 id="tokens-title">Token context directory.</h2>
            </div>
            <span className="section-meta">Market &amp; holder coverage</span>
          </div>

          <div className="coverage-bar">
            <span className="coverage-chip">
              OHLCV paths: {ohlcvCoverage}/{snapshot.tokens.length}
            </span>
            <span className="coverage-chip">
              Top-holder snapshots: {topHolderCoverage}/{snapshot.tokens.length}
            </span>
            <span className="coverage-chip">
              {houseSoldCoverage > 0 || holderShareCoverage === 0
                ? `House-sold coverage: ${houseSoldCoverage}/${snapshot.tokens.length}`
                : `Top-holder share metrics: ${holderShareCoverage}/${snapshot.tokens.length}`}
            </span>
          </div>

          {snapshot.tokens.length > 0 ? (
            <TokenDirectory tokens={directoryTokens} />
          ) : (
            <StateMessage
              state="empty"
              title="No token context yet"
              detail="Token cards will appear when the snapshot provides token observations."
            />
          )}
        </section>

        {/* Provenance & Endpoint Attribution */}
        <section className="evidence-band">
          <div>
            <p className="eyebrow">Endpoint attribution</p>
            <h2>Evidence stays inside the snapshot.</h2>
          </div>
          <div className="evidence-points">
            <div>
              <strong>Snapshot endpoint</strong>
              <p>
                Wallet, token, overlap, concentration, and realized-PnL metrics
                come directly from the published server snapshot and its declared
                analysis window.
              </p>
            </div>
            <div>
              <strong>CoinGecko Onchain endpoint</strong>
              <p>
                CoinGecko supplies Solana pool context, prices, OHLCV paths, and
                top-trader profit rows. Counterparty losses are not paired on snapshot
                rows, so multi-swap win rate is verified on demand via Solana RPC.
              </p>
            </div>
            <div>
              <strong>Read-only wallet endpoint</strong>
              <p>
                <code>POST /api/wallet/check</code> inspects snapshot evidence for
                any canonical Solana address — no private key, transaction, or
                signature required.
              </p>
            </div>
          </div>
        </section>

        {/* Interactive Steward-Style Snapshot API Playground */}
        <ApiPlayground
          sampleWallet={
            defaultTopWallet?.address ?? "92L7sDvAz99hBhB4UMHDoUFbQDpMwry5JmW5eVnRikDR"
          }
        />

        {/* Shared Handshake/BaseRate/Steward Mainnet USDC API Pricing Tiers */}
        <PricingSection compact />

        {/* Why This Product Exists */}
        <section className="submission-section" id="business">
          <div className="submission-intro">
            <p className="eyebrow">Why this product exists</p>
            <h2>Research before the next exit.</h2>
            <p>
              The House is built for traders, researchers, and token communities
              who want auditable wallet recurrence evidence without buying signals
              or trusting unverified screenshots.
            </p>
          </div>
          <div className="submission-grid">
            <article className="submission-card">
              <p className="eyebrow">Who uses it</p>
              <p>
                Research desks, Solana token communities, and risk analysts
                checking recurring profit concentration across shared launches.
              </p>
            </article>
            <article className="submission-card">
              <p className="eyebrow">Metered API model</p>
              <p>
                <strong>0 / 10 / 50 USDC</strong> tiered API access aligned with
                Base Rate and Handshake (plus a 14-day Pro Trial for wallets &amp;
                bots).
              </p>
            </article>
            <article className="submission-card">
              <p className="eyebrow">Public interfaces</p>
              <p>
                Versioned read API, TypeScript SDK (<code>@sieralabsthehouse/sdk</code>),
                and MCP server (Streamable HTTP <code>/api/mcp</code> + stdio{" "}
                <code>@sieralabsthehouse/mcp</code>) all read
                the exact same snapshot.
              </p>
            </article>
            <article className="submission-card">
              <p className="eyebrow">Distribution &amp; reports</p>
              <p>
                Public share cards, wallet embeds, community research pages, and
                weekly coverage reports keep every claim reproducible.
              </p>
            </article>
          </div>
        </section>

        {/* Explicit Analytical Boundaries */}
        <section className="limits-section">
          <div>
            <p className="eyebrow">Read the result correctly</p>
            <h2>Useful because it has boundaries.</h2>
          </div>
          <ul>
            <li>The snapshot is bounded — it is not the entire Solana market.</li>
            <li>Top-trader profit share is not total token market profit.</li>
            <li>Realized PnL depends on snapshot coverage and the stated method.</li>
            <li>Every verdict applies only to the analyzed period and token set.</li>
            <li>
              <Link href="/methodology">
                Read the full methodology, sensitivity, and limitations →
              </Link>
            </li>
          </ul>
        </section>

        <SiteFooter sourceText={source} analysisWindow={snapshot.analysisWindow} />
      </main>
    </>
  );
}
