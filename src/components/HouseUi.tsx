import Link from "next/link";
import type { HouseSnapshot, TokenSnapshot, WalletSnapshot } from "@/lib/contracts";
import type { ViewState, WalletVerdictSnapshot } from "@/lib/ui";
import { WalletCheck } from "@/components/WalletCheck";

const numberFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const currencyFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

function formatNumber(value: number | null, suffix = "") {
  return value === null || !Number.isFinite(value) ? "—" : `${numberFormatter.format(value)}${suffix}`;
}

function formatUsd(value: number | null) {
  return value === null || !Number.isFinite(value) ? "—" : currencyFormatter.format(value);
}

function shortAddress(address: string | null) {
  if (!address) return "Wallet not selected";
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

function sourceLabel(source: HouseSnapshot["source"]) {
  return source === "fixture" ? "Fixture demo" : "CoinGecko snapshot";
}

function snapshotDate(value: string | null) {
  if (!value) return "Not connected";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
}

export function StateMessage({ state, title, detail }: { state: ViewState; title: string; detail: string }) {
  return (
    <div className={`state-message state-${state}`} role={state === "error" ? "alert" : undefined}>
      <span className="state-dot" aria-hidden="true" />
      <div><strong>{title}</strong><p>{detail}</p></div>
    </div>
  );
}

export function MetricCard({ label, value, note }: { label: string; value: string; note: string }) {
  return <article className="metric-card"><p className="label">{label}</p><p className="metric-value">{value}</p><p className="metric-note">{note}</p></article>;
}

export function TokenCard({ token, index, evidenceCount }: { token: TokenSnapshot; index: number; evidenceCount: number }) {
  return (
    <article className={`token-card token-card-${index % 3}`}>
      <div className="token-mark" aria-hidden="true">{token.symbol.slice(0, 1).toUpperCase()}</div>
      <div className="token-copy"><p className="token-symbol">{token.symbol}</p><p className="token-name">{token.name}</p><span className="token-evidence">{evidenceCount} evidence row{evidenceCount === 1 ? "" : "s"}</span></div>
      <div className="token-stats"><strong>{formatUsd(token.priceUsd)}</strong><span className={token.priceChange24hPercent !== null && token.priceChange24hPercent >= 0 ? "positive" : "negative"}>{formatNumber(token.priceChange24hPercent, "%")}</span></div>
    </article>
  );
}

export function WalletRow({ wallet }: { wallet: WalletSnapshot }) {
  return <Link className="wallet-row" href={`/wallet/${encodeURIComponent(wallet.address)}`}><span className="rank">{String(wallet.rank).padStart(2, "0")}</span><span className="wallet-address"><strong>{shortAddress(wallet.address)}</strong><small>{wallet.tokenCount} token{wallet.tokenCount === 1 ? "" : "s"} in snapshot</small></span><span className="wallet-winrate">{formatNumber(wallet.winRatePercent, "%")}<small>win rate</small></span><span className="wallet-pnl">{formatUsd(wallet.realizedPnlUsd)}<small>realized PnL</small></span></Link>;
}

export function WalletVerdictCard({ snapshot }: { snapshot: WalletVerdictSnapshot }) {
  const isReady = snapshot.status === "ready" && snapshot.address;
  return <article className="verdict-card" aria-labelledby="verdict-title"><div className="verdict-topline"><p className="eyebrow">Wallet verdict</p><span className="share-chip">Shareable card</span></div><h1 id="verdict-title">{isReady ? "A wallet worth watching" : "Wallet verdict unavailable"}</h1><p className="verdict-address">{shortAddress(snapshot.address)}</p>{isReady ? <div className="verdict-grid"><div><span>Realized PnL</span><strong>{formatUsd(snapshot.realizedPnlUsd)}</strong></div><div><span>Win rate</span><strong>{formatNumber(snapshot.winRatePercent, "%")}</strong></div><div><span>Tokens tracked</span><strong>{formatNumber(snapshot.tokenCount)}</strong></div></div> : <StateMessage state="empty" title="No wallet snapshot" detail="This card stays data-bound. Connect a typed snapshot to render a verdict; no signing or inference happens here." />}<p className="card-footnote">The House · snapshot source: {snapshot.source}</p></article>;
}

function Step({ number, title, detail }: { number: string; title: string; detail: string }) {
  return <article className="step-card"><span className="step-number">{number}</span><h3>{title}</h3><p>{detail}</p></article>;
}

function SubmissionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return <article className="submission-card"><p className="eyebrow">{title}</p><p>{children}</p></article>;
}

export function Dashboard({ snapshot }: { snapshot: HouseSnapshot }) {
  const hasData = snapshot.wallets.length > 0 || snapshot.tokens.length > 0;
  const topWallets = snapshot.wallets.slice(0, 5);
  const evidenceRows = snapshot.walletEvidence.reduce((sum, wallet) => sum + wallet.observations.length, 0);
  const evidenceByToken = new Map<string, number>();
  for (const wallet of snapshot.walletEvidence) {
    for (const observation of wallet.observations) {
      evidenceByToken.set(observation.tokenId, (evidenceByToken.get(observation.tokenId) ?? 0) + 1);
    }
  }
  const source = sourceLabel(snapshot.source);

  return (
    <main className="page-shell">
      <header className="topbar"><Link className="brand" href="/" aria-label="The House home"><span className="brand-mark" aria-hidden="true">H</span> The House</Link><nav aria-label="Primary navigation"><a className="active" href="#overview">Overview</a><a href="#how-it-works">How it works</a><a href="#wallet-check">Check wallet</a><a href="#submission">Why it matters</a></nav><span className="data-badge"><span className="live-dot" aria-hidden="true" /> {source}</span></header>

      <section className="dashboard-hero" id="overview"><div className="hero-copy-block"><p className="eyebrow">Solana wallet intelligence</p><h1>Find the wallets<br /><em>that keep winning.</em></h1><p className="hero-copy">The House finds repeat winners across tokens, shows the evidence behind the pattern, and compares your recorded PnL with theirs.</p><div className="hero-actions"><a className="primary-action" href="#leaderboard">See repeat winners <span>↓</span></a><a className="text-action" href="#wallet-check">Check my wallet <span>→</span></a></div></div><aside className="hero-data-card"><div className="data-card-top"><span>Demo snapshot</span><span className="status-pill">{snapshot.source === "fixture" ? "Not live" : "Loaded"}</span></div><strong>{snapshot.analysisWindow}</strong><dl><div><dt>Source</dt><dd>{source}</dd></div><div><dt>Updated</dt><dd>{snapshotDate(snapshot.generatedAt)}</dd></div><div><dt>Network</dt><dd>Solana</dd></div></dl></aside></section>

      <section className="promise-strip" aria-label="Product promise"><strong>One sentence:</strong><span>Find repeat winners across Solana tokens, then test if your wallet became their exit liquidity.</span></section>

      <section className="how-it-works" id="how-it-works" aria-labelledby="how-title"><div className="section-heading"><div><p className="eyebrow">A three-minute investigation</p><h2 id="how-title">From pattern to personal answer.</h2></div><span className="section-meta">No wallet signing</span></div><div className="steps-grid"><Step number="01" title="Find the pattern" detail="Start with the snapshot leaderboard. Repeat winners are ranked from the wallets and tokens actually present in this period." /><Step number="02" title="Open the evidence" detail="Compare each token observation, the recorded PnL, and the analysis window. The House does not fill missing fields with guesses." /><Step number="03" title="Check your wallet" detail="Paste a canonical Solana address. The read-only route compares recorded losses with repeat-winner PnL only when evidence exists." /></div></section>

      {!hasData && <StateMessage state="empty" title="Snapshot is ready for data" detail="The checked-in fixture has no wallet or token observations yet. The shell will not invent analytics while the pipeline is disconnected." />}

      <section className="metric-grid" aria-label="Snapshot coverage"><MetricCard label="Wallets screened" value={formatNumber(snapshot.wallets.length)} note="Validated addresses in this snapshot" /><MetricCard label="Tokens compared" value={formatNumber(snapshot.tokens.length)} note="Token records available for this period" /><MetricCard label="Evidence rows" value={formatNumber(evidenceRows)} note="Wallet-token observations with a PnL method" /></section>

      <div className="content-grid" id="leaderboard"><section className="panel winners-panel" aria-labelledby="winners-title"><div className="section-heading"><div><p className="eyebrow">Step 01 · Find the pattern</p><h2 id="winners-title">Repeat-winner watchlist</h2></div><span className="section-meta">Top {topWallets.length}</span></div><p className="section-lede">A compact view of wallets that appear across the analyzed token set. This is snapshot coverage, not a claim about the whole market.</p>{topWallets.length ? <div className="wallet-list">{topWallets.map((wallet) => <WalletRow key={wallet.address} wallet={wallet} />)}</div> : <StateMessage state="empty" title="No wallets yet" detail="Wallets appear here when the snapshot provides validated entries." />}</section><section className="panel tokens-panel" aria-labelledby="tokens-title"><div className="section-heading"><div><p className="eyebrow">Step 02 · Open the evidence</p><h2 id="tokens-title">Token context</h2></div><span className="section-meta">Market data</span></div><p className="section-lede">When a live snapshot is loaded, CoinGecko supplies price, 24h change, and market-cap context. It does not prove wallet profit by itself.</p>{snapshot.tokens.length ? <div className="token-stack">{snapshot.tokens.slice(0, 3).map((token, index) => <TokenCard key={token.id} token={token} index={index} evidenceCount={evidenceByToken.get(token.id) ?? 0} />)}</div> : <StateMessage state="empty" title="No token context yet" detail="Token cards will appear when the snapshot provides token observations." />}</section></div>

      <section className="wallet-check-shell" id="wallet-check"><WalletCheck /></section>

      <section className="evidence-band"><div><p className="eyebrow">What the demo can prove</p><h2>Evidence stays inside the snapshot.</h2></div><div className="evidence-points"><div><strong>Solana</strong><p>Canonical base58 address validation and a read-only wallet evidence route. No transaction, private key, or trading recommendation.</p></div><div><strong>CoinGecko</strong><p>Market context for token price, 24h change, and market cap when the live snapshot path is enabled. The current badge tells you when this is only fixture data.</p></div><div><strong>Honest output</strong><p>Realized PnL is tied to the declared period and method. Missing coverage returns an empty or insufficient state instead of a made-up score.</p></div></div></section>

      <section className="submission-section" id="submission" aria-labelledby="submission-title"><div className="submission-intro"><p className="eyebrow">Why this product exists</p><h2 id="submission-title">A clearer answer to a painful trading question.</h2><p>Traders can see token charts and individual wallets, but cross-token repeat winners and personal exit-liquidity evidence rarely sit in one readable workflow.</p></div><div className="submission-grid"><SubmissionCard title="Problem">A trader exits after a loss without knowing whether the same wallets repeatedly captured the upside across tokens.</SubmissionCard><SubmissionCard title="User">Active Solana traders, researchers, and communities who need a fast, evidence-based read before copying a narrative.</SubmissionCard><SubmissionCard title="Difference">The House joins recurrence across tokens with a personal wallet check. It explains the evidence instead of producing a black-box buy signal.</SubmissionCard><SubmissionCard title="Business path">A free weekly snapshot can bring users in. Paid history, broader coverage, exports, saved comparisons, and team reports create recurring research value.</SubmissionCard></div></section>

      <section className="limits-section"><div><p className="eyebrow">Read the result correctly</p><h2>Useful because it has boundaries.</h2></div><ul><li>The snapshot is not the whole market.</li><li>Profit-share is not total market profit.</li><li>Realized PnL depends on coverage and the stated method.</li><li>A verdict applies only to the analyzed period and tokens.</li><li>This is research evidence, not a buy signal or copy-trading product.</li></ul></section>

      <footer className="footer"><span>The House · Solana wallet intelligence</span><span>{source} · {snapshot.analysisWindow}</span></footer>
    </main>
  );
}
