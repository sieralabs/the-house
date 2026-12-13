import Link from "next/link";
import { NavbarDock } from "@/components/NavbarDock";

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
  return <NavbarDock sourceText={sourceText} isHome={isHome} activePath={activePath} />;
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
          <HackathonBannerStrip compact />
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
              height={24}
            />
          </a>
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
