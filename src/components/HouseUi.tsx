import type { HouseSnapshot, TokenSnapshot, WalletSnapshot } from "@/lib/contracts";
import type { ViewState, WalletVerdictSnapshot } from "@/lib/ui";
import Link from "next/link";

const numberFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
});

function formatNumber(value: number | null, suffix = "") {
  return value === null || !Number.isFinite(value)
    ? "—"
    : `${numberFormatter.format(value)}${suffix}`;
}

function formatUsd(value: number | null) {
  return value === null || !Number.isFinite(value)
    ? "—"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
      }).format(value);
}

function shortAddress(address: string | null) {
  if (!address) return "Wallet not selected";
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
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
    <div className={`state-message state-${state}`} role={state === "error" ? "alert" : undefined}>
      <span className="state-dot" aria-hidden="true" />
      <div>
        <strong>{title}</strong>
        <p>{detail}</p>
      </div>
    </div>
  );
}

export function MetricCard({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <article className="metric-card">
      <p className="label">{label}</p>
      <p className="metric-value">{value}</p>
      <p className="metric-note">{note}</p>
    </article>
  );
}

export function TokenCard({ token, index }: { token: TokenSnapshot; index: number }) {
  return (
    <article className={`token-card token-card-${index % 3}`}>
      <div className="token-mark" aria-hidden="true">{token.symbol.slice(0, 1).toUpperCase()}</div>
      <div className="token-copy">
        <p className="token-symbol">{token.symbol}</p>
        <p className="token-name">{token.name}</p>
      </div>
      <div className="token-stats">
        <strong>{formatUsd(token.priceUsd)}</strong>
        <span className={token.priceChange24hPercent !== null && token.priceChange24hPercent >= 0 ? "positive" : "negative"}>
          {formatNumber(token.priceChange24hPercent, "%")}
        </span>
      </div>
    </article>
  );
}

export function WalletRow({ wallet }: { wallet: WalletSnapshot }) {
  return (
    <Link className="wallet-row" href={`/wallet/${encodeURIComponent(wallet.address)}`}>
      <span className="rank">{String(wallet.rank).padStart(2, "0")}</span>
      <span className="wallet-address">{shortAddress(wallet.address)}</span>
      <span className="wallet-winrate">{formatNumber(wallet.winRatePercent, "%")}</span>
      <span className="wallet-pnl">{formatUsd(wallet.realizedPnlUsd)}</span>
    </Link>
  );
}

export function WalletVerdictCard({ snapshot }: { snapshot: WalletVerdictSnapshot }) {
  const isReady = snapshot.status === "ready" && snapshot.address;

  return (
    <article className="verdict-card" aria-labelledby="verdict-title">
      <div className="verdict-topline">
        <p className="eyebrow">Wallet verdict</p>
        <span className="share-chip">Shareable card</span>
      </div>
      <h1 id="verdict-title">{isReady ? "A wallet worth watching" : "Wallet verdict unavailable"}</h1>
      <p className="verdict-address">{shortAddress(snapshot.address)}</p>
      {isReady ? (
        <div className="verdict-grid">
          <div><span>Realized PnL</span><strong>{formatUsd(snapshot.realizedPnlUsd)}</strong></div>
          <div><span>Win rate</span><strong>{formatNumber(snapshot.winRatePercent, "%")}</strong></div>
          <div><span>Tokens tracked</span><strong>{formatNumber(snapshot.tokenCount)}</strong></div>
        </div>
      ) : (
        <StateMessage state="empty" title="No wallet snapshot" detail="This card stays data-bound. Connect a typed snapshot to render a verdict; no signing or inference happens here." />
      )}
      <p className="card-footnote">The House · snapshot source: {snapshot.source}</p>
    </article>
  );
}

export function Dashboard({ snapshot }: { snapshot: HouseSnapshot }) {
  const hasData = snapshot.wallets.length > 0 || snapshot.tokens.length > 0;
  const topWallets = snapshot.wallets.slice(0, 5);

  return (
    <main className="page-shell">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="The House home"><span className="brand-mark" aria-hidden="true">H</span> The House</Link>
        <nav aria-label="Primary navigation"><a className="active" href="#overview">Overview</a><a href="#methodology">Methodology</a><a href="#weekly-report">Weekly report</a></nav>
        <span className="data-badge"><span className="live-dot" aria-hidden="true" /> {snapshot.source === "fixture" ? "Fixture mode" : "CoinGecko snapshot"}</span>
      </header>

      <section className="dashboard-hero" id="overview">
        <div>
          <p className="eyebrow">Cross-token wallet intelligence</p>
          <h1>Find the wallets<br /><em>the market follows.</em></h1>
          <p className="hero-copy">A focused view of repeat winners, their share of profit, and the tokens that keep appearing in their path.</p>
        </div>
        <div className="hero-stamp"><span>Snapshot</span><strong>{snapshot.generatedAt ? snapshot.generatedAt : "Not connected"}</strong><small>Source: {snapshot.source}</small></div>
      </section>

      {!hasData && <StateMessage state="empty" title="Snapshot is ready for data" detail="The checked-in fixture has no wallet or token observations yet. The shell will not invent analytics while the pipeline is disconnected." />}

      <section className="metric-grid" aria-label="Key analytics">
        <MetricCard label="Wallets in snapshot" value={snapshot.wallets.length ? formatNumber(snapshot.wallets.length) : "—"} note="Validated wallets supplied by the snapshot" />
        <MetricCard label="share of top-trader profit" value="—" note="Requires profit attribution in snapshot" />
        <MetricCard label="Tokens in study" value={snapshot.tokens.length ? formatNumber(snapshot.tokens.length) : "—"} note="Distinct token observations" />
      </section>

      <div className="content-grid">
        <section className="panel winners-panel" aria-labelledby="winners-title">
          <div className="section-heading"><div><p className="eyebrow">Leaderboard</p><h2 id="winners-title">Wallets in snapshot</h2></div><span className="section-meta">Top 5</span></div>
          {topWallets.length ? <div className="wallet-list">{topWallets.map((wallet) => <WalletRow key={wallet.address} wallet={wallet} />)}</div> : <StateMessage state="empty" title="No wallets yet" detail="Wallets appear here when the snapshot provides validated entries." />}
        </section>

        <section className="panel tokens-panel" aria-labelledby="tokens-title">
          <div className="section-heading"><div><p className="eyebrow">Concentration</p><h2 id="tokens-title">Token cards</h2></div><span className="section-meta">Overlap view</span></div>
          {snapshot.tokens.length ? <div className="token-stack">{snapshot.tokens.slice(0, 3).map((token, index) => <TokenCard key={token.id} token={token} index={index} />)}</div> : <StateMessage state="empty" title="No token overlap yet" detail="Token cards will overlap here once a snapshot provides token observations." />}
        </section>
      </div>

      <section className="report-section" id="weekly-report" aria-labelledby="report-title">
        <div className="report-intro"><p className="eyebrow">Weekly report</p><h2 id="report-title">A calm read on<br /><em>who kept winning.</em></h2><p>Weekly summaries are rendered from the same typed snapshot as the dashboard. No live request is made from this shell.</p></div>
        <div className="report-empty"><span className="report-number">W—</span><StateMessage state="empty" title="Report not available" detail="A reporting period and attribution data are required before a weekly report can be shown." /></div>
      </section>

      <section className="methodology" id="methodology" aria-labelledby="method-title"><div><p className="eyebrow">Methodology</p><h2 id="method-title">Evidence over noise.</h2></div><p>We compare wallet activity across tokens, then surface repeated outcomes from a supplied snapshot. This interface intentionally does not sign wallets, infer verdicts, or fill gaps with synthetic analytics.</p></section>

      <footer className="footer"><span>The House · UI shell</span><span>Snapshot-safe by design</span></footer>
    </main>
  );
}
