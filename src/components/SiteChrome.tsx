import Link from "next/link";

export function HackathonBannerStrip({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={compact ? "sponsors-strip compact" : "sponsors-strip"}
      aria-label="Ecosystem and data providers"
    >
      <span className="sponsors-label">POWERED BY</span>
      <a
        href="https://www.coingecko.com/en/api"
        target="_blank"
        rel="noreferrer noopener"
        className="sponsor-badge sponsor-cg"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/coingecko-mark.svg"
          alt="CoinGecko"
          width={16}
          height={16}
        />
        <span>Data by CoinGecko API</span>
      </a>
      <a
        href="https://solana.com"
        target="_blank"
        rel="noreferrer noopener"
        className="sponsor-badge"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/solana-mark.png"
          alt="Solana"
          width={15}
          height={15}
        />
        <span>Built on Solana</span>
      </a>
      <span className="sponsor-badge sponsor-track">
        <i className="superteam-dot" aria-hidden="true" />
        <span>Superteam × CoinGecko Track</span>
      </span>
    </div>
  );
}

export function SiteNavbar({
  sourceText,
  isHome = false,
  activePath = "/",
}: {
  sourceText: string;
  isHome?: boolean;
  activePath?: string;
}) {
  const prefix = isHome ? "" : "/";
  return (
    <header className="topbar-wrap">
      <div className="topbar">
        <Link className="brand" href="/" aria-label="The House home">
          <span className="brand-mark" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/the-house-mark.svg"
              alt=""
              width={32}
              height={32}
            />
          </span>
          <span className="brand-name">
            the house<span className="brand-dot">.</span>
          </span>
        </Link>

        <nav className="primary-nav" aria-label="Primary navigation">
          <a className={activePath === "/" ? "active" : undefined} href={`${prefix}#workspace`}>
            Workspace
          </a>
          <a href={`${prefix}#tokens`}>Tokens</a>
          <a href={`${prefix}#wallet-check`}>Check wallet</a>
          <Link
            className={activePath === "/weekly" ? "active" : undefined}
            href="/weekly"
          >
            Weekly report
          </Link>
          <Link
            className={activePath === "/methodology" ? "active" : undefined}
            href="/methodology"
          >
            Methodology
          </Link>
          <Link
            className={activePath === "/sdk-mcp" ? "active" : undefined}
            href="/sdk-mcp"
          >
            SDK / MCP
          </Link>
          <Link
            className={activePath === "/pricing" ? "active" : undefined}
            href="/pricing"
          >
            Pricing
          </Link>
        </nav>

        <div className="topbar-right">
          <span className="data-badge" title="Snapshot source status">
            <span className="live-dot" aria-hidden="true" />
            {sourceText}
          </span>
          <a className="nav-cta-btn" href={`${prefix}#wallet-check`}>
            Trace Wallet
          </a>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter({
  sourceText,
  analysisWindow,
}: {
  sourceText: string;
  analysisWindow: string;
}) {
  return (
    <footer className="site-footer">
      <div className="footer-top">
        <div className="footer-brand-col">
          <div className="footer-wordmark">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/the-house-mark.svg"
              alt=""
              width={34}
              height={34}
              className="footer-brand-mark"
            />
            <span>
              the house<span className="brand-dot">.</span>
            </span>
          </div>
          <p className="footer-tagline">
            Read-only Solana wallet intelligence — ranking repeat winners, mapping
            token overlap, and auditing exit-liquidity evidence from bounded
            snapshots.
          </p>
        </div>

        <div className="footer-badges-col">
          <a
            href="https://www.coingecko.com/en/api"
            target="_blank"
            rel="noreferrer noopener"
            className="footer-cg-lockup"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/coingecko-dark.png"
              alt="Data provided by CoinGecko"
              height={28}
            />
          </a>
          <HackathonBannerStrip compact />
        </div>
      </div>

      <div className="footer-bottom">
        <span>
          © {new Date().getFullYear()} SIERA Labs · The House · {sourceText} ·{" "}
          {analysisWindow}
        </span>
        <div className="footer-links">
          <Link href="/weekly">Weekly snapshot</Link>
          <Link href="/methodology">Methodology &amp; limits</Link>
          <Link href="/sdk-mcp">API / SDK / MCP</Link>
          <Link href="/pricing">Research tiers</Link>
          <a
            href="https://github.com/sieralabs/the-house"
            rel="noreferrer"
            target="_blank"
          >
            GitHub repository
          </a>
        </div>
      </div>
    </footer>
  );
}
