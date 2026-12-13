"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteChrome";

export interface DocsSnapshotSummary {
  source: "fixture" | "coingecko";
  sourceText: string;
  generatedAt: string;
  analysisWindow: string;
  walletCount: number;
  qualifiedCount: number;
  excludedOutliers: number;
  tokenCount: number;
  ohlcvCount: number;
  topHoldersCount: number;
  houseSoldCount: number;
  holderShareCount: number;
  sampleWallet: string;
  sampleTokenId: string;
}

interface NavItem {
  id: string;
  label: string;
  keywords: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export const DOCS_NAV_GROUPS: NavGroup[] = [
  {
    title: "Getting Started",
    items: [
      { id: "overview", label: "Overview", keywords: "the house solana wallet intelligence coingecko" },
      { id: "quickstart", label: "Quick Start (60s)", keywords: "watchlist check wallet rpc token" },
      { id: "wallets", label: "Wallet Inspection & SIWS", keywords: "helius rpc closed swaps sign-in ed25519" },
    ],
  },
  {
    title: "Methodology & Data",
    items: [
      { id: "architecture", label: "Snapshot Pipeline & Flow", keywords: "coingecko megafilter snapshot latest.json" },
      { id: "qualification", label: "Qualification & Exclusions", keywords: "repeat winner n=3 outlier exclusion" },
      { id: "coverage", label: "Coverage & Boundaries", keywords: "win rate null house sold ohlcv holders" },
    ],
  },
  {
    title: "API, SDK & MCP",
    items: [
      { id: "rest-api", label: "REST API & Swagger / OpenAPI", keywords: "openapi swagger json endpoints rest" },
      { id: "sdk", label: "TypeScript SDK", keywords: "@sieralabsthehouse/sdk createHouseClient npm" },
      { id: "mcp", label: "MCP Server", keywords: "@sieralabsthehouse/mcp stdio tools" },
    ],
  },
  {
    title: "Billing & Operations",
    items: [
      { id: "billing", label: "API Tiers & USDC Billing", keywords: "explorer pro trial institutional usdc keys" },
      { id: "faq", label: "FAQ & Verification Limits", keywords: "winrate helius limits self host" },
    ],
  },
];

function CodeBlock({ code, label }: { code: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="gb-pre-wrap" aria-label={label ?? "Code snippet"}>
      <button
        type="button"
        onClick={() => void onCopy()}
        className={`gb-copy ${copied ? "done" : ""}`}
      >
        {copied ? "Copied ✓" : "Copy"}
      </button>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

export default function DocsClient({ summary }: { summary: DocsSnapshotSummary }) {
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState("overview");
  const [menuOpen, setMenuOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT") {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === "Escape") {
        setQuery("");
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const ids = DOCS_NAV_GROUPS.flatMap((g) => g.items.map((i) => i.id));
    const sections = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-90px 0px -65% 0px", threshold: 0.01 },
    );

    for (const s of sections) observer.observe(s);
    return () => observer.disconnect();
  }, []);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return DOCS_NAV_GROUPS;
    return DOCS_NAV_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.keywords.toLowerCase().includes(q) ||
          item.id.toLowerCase().includes(q),
      ),
    })).filter((g) => g.items.length > 0);
  }, [query]);

  const jumpLink = (id: string) => {
    setMenuOpen(false);
    setActiveId(id);
  };

  return (
    <div className="gb-page">
      <header className="gb-nav">
        <div className="gb-nav-in">
          <Link className="gb-brand" href="/">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/the-house-mark.svg" alt="" width={26} height={26} />
            <span>
              The House<span className="brand-dot">.</span>
            </span>
            <span className="gb-badge">DOCS</span>
          </Link>

          <div className="gb-search">
            <span className="gb-s-ico" aria-hidden="true">
              ⌕
            </span>
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => {
                const next = e.target.value;
                setQuery(next);
                if (next.trim().length > 0) {
                  setMenuOpen(true);
                } else {
                  setMenuOpen(false);
                }
              }}
              placeholder="Search docs..."
              aria-label="Search The House documentation"
            />
            <kbd>/</kbd>
          </div>

          <button
            type="button"
            className="gb-burger"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <span>{menuOpen ? "Close" : "Menu"}</span>
          </button>

          <div className="gb-actions">
            <a className="gb-pill-link" href="/api/docs">
              Swagger UI
            </a>
            <a className="gb-pill-link" href="/api/docs/json">
              OpenAPI JSON
            </a>
            <Link className="gb-pill-link" href="/sdk-mcp">
              SDK / MCP
            </Link>
            <Link className="gb-pill-link primary" href="/">
              ← Workspace
            </Link>
          </div>
        </div>
      </header>

      <div className="gb-shell">
        <aside className={`gb-side ${menuOpen ? "open" : ""}`} aria-label="Documentation sidebar">
          {filteredGroups.length === 0 ? (
            <p style={{ color: "var(--muted)", fontSize: "13px", padding: "8px 12px" }}>
              No matching sections for &ldquo;{query}&rdquo;.
            </p>
          ) : (
            filteredGroups.map((group) => (
              <div className="gb-group" key={group.title}>
                <h4>{group.title}</h4>
                {group.items.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={() => jumpLink(item.id)}
                    className={activeId === item.id ? "active" : ""}
                  >
                    {item.label}
                  </a>
                ))}
              </div>
            ))
          )}
        </aside>

        <main className="gb-main">
          <section className="gb-hero" id="top">
            <span className="gb-eyebrow">
              <span className="live-dot" aria-hidden="true" />
              {summary.sourceText} · {summary.analysisWindow} · {summary.tokenCount} tokens
            </span>
            <h1>
              The House <span className="accent">Technical Handbook</span>
            </h1>
            <p>
              Read-only Solana wallet intelligence documentation: repeat-winner screening
              methodology, on-click live Solana RPC swap auditing, TypeScript SDK, MCP server,
              Mainnet USDC API billing, and interactive OpenAPI / Swagger reference.
            </p>

            <div className="gb-hero-cta">
              <a className="gb-pill-link primary" href="/api/docs">
                Open Swagger UI (/api/docs) ↗
              </a>
              <a className="gb-pill-link" href="/api/docs/json">
                Download OpenAPI 3.0.3 JSON ↗
              </a>
              <Link className="gb-pill-link" href="/methodology">
                Methodology Page →
              </Link>
            </div>

            <div className="gb-cards">
              <a className="gb-card" href="#quickstart">
                <b>1. Quick Start →</b>
                <span>Inspect the repeat-winner cohort and check any Solana wallet in seconds.</span>
              </a>
              <a className="gb-card" href="#qualification">
                <b>2. Repeat-Winner Rules →</b>
                <span>N &ge; 3 distinct positive mints, bot exclusions, and outlier holdbacks.</span>
              </a>
              <a className="gb-card" href="#rest-api">
                <b>3. OpenAPI &amp; Swagger →</b>
                <span>Try all REST endpoints live via /api/docs or import /api/docs/json.</span>
              </a>
              <a className="gb-card" href="#sdk">
                <b>4. SDK &amp; MCP →</b>
                <span>Typed @sieralabsthehouse/sdk client and stdio MCP tool server.</span>
              </a>
            </div>
          </section>

          <section className="gb-sec" id="overview">
            <h2>
              Overview
              <a className="gb-anchor" href="#overview" aria-label="Anchor Overview">
                #
              </a>
            </h2>
            <p className="gb-lead">
              <strong>The House</strong> separates persistent multi-token Solana repeat winners from
              single-token luck, infrastructure bots, and unverified outliers — without touching
              private keys or inventing unsupported metrics.
            </p>
            <ul>
              <li>
                <strong>Deterministic Snapshot Layer:</strong> Reads a versioned server snapshot (
                <code>SNAPSHOT_PATH</code>, currently <strong>{summary.walletCount.toLocaleString()}</strong>{" "}
                wallets across <strong>{summary.tokenCount.toLocaleString()}</strong> tokens,{" "}
                <code>{summary.source}</code> source).
              </li>
              <li>
                <strong>Strict Qualification:</strong> Only wallets with positive realized PnL across
                at least <strong>N &ge; 3</strong> distinct tokens (after removing automated/MEV rows
                and statistical outliers) enter the qualified cohort (currently{" "}
                <strong>{summary.qualifiedCount.toLocaleString()}</strong> wallets).
              </li>
              <li>
                <strong>On-Click Live RPC Audit:</strong> Clicking a wallet triggers an optional
                on-demand Solana RPC inspection (<code>POST /api/wallet/rpc</code>) over closed
                token round-trips, cached server-side for 5 minutes.
              </li>
              <li>
                <strong>Read-Only by Construction:</strong> Public research requires zero signing.
                Optional Ed25519 message signing (SIWS) is strictly read-only to prove address
                ownership or manage API keys.
              </li>
            </ul>
          </section>

          <section className="gb-sec" id="quickstart">
            <h2>
              Quick Start (60s)
              <a className="gb-anchor" href="#quickstart" aria-label="Anchor Quick Start">
                #
              </a>
            </h2>
            <p className="gb-lead">
              Explore wallet recurrence on <Link href="/">the-house.sieralabs.com</Link> or query the
              read API directly.
            </p>
            <ol>
              <li>
                <strong>Browse the Workspace:</strong> Inspect the{" "}
                <strong>Repeat-Winner Watchlist</strong>, filter by wallet prefix, or click any
                address to inspect shared-mint clusters and token concentration.
              </li>
              <li>
                <strong>Trace Any Wallet:</strong> Paste a canonical Base58 Solana address into{" "}
                <strong>Check Wallet</strong> (<code>POST /api/wallet/check</code>) to compare
                overlap against the qualified repeat-winner cohort.
              </li>
              <li>
                <strong>Run On-Click Live RPC Check:</strong> On any{" "}
                <Link href={`/wallet/${summary.sampleWallet}`}>wallet page</Link>, trigger live
                Solana RPC inspection (<code>POST /api/wallet/rpc</code>) to verify closed swap
                round-trips directly from chain transactions.
              </li>
              <li>
                <strong>Inspect API Specs:</strong> Open <a href="/api/docs">/api/docs</a> for
                interactive Swagger UI or fetch <a href="/api/docs/json">/api/docs/json</a> for
                automation.
              </li>
            </ol>
            <CodeBlock
              label="Quick curl check"
              code={`curl -s "https://the-house.sieralabs.com/api/watchlist?limit=5"
curl -s -X POST https://the-house.sieralabs.com/api/wallet/check \\
  -H "content-type: application/json" \\
  -d '{"address":"${summary.sampleWallet}"}'`}
            />
          </section>

          <section className="gb-sec" id="wallets">
            <h2>
              Wallet Inspection &amp; SIWS
              <a className="gb-anchor" href="#wallets" aria-label="Anchor Wallet Inspection">
                #
              </a>
            </h2>
            <p className="gb-lead">
              Two complementary inspection modes keep CoinGecko API quota bounded while allowing
              on-chain verification whenever a researcher drills into a wallet.
            </p>
            <ul>
              <li>
                <strong>Snapshot Comparison (<code>POST /api/wallet/check</code>):</strong> Instant,
                offline verdict (<code>qualified-exit-liquidity</code>, <code>not-qualified</code>, or{" "}
                <code>insufficient-data</code>) showing overlap observations and watchlist rank.
              </li>
              <li>
                <strong>On-Click Live RPC Inspection (<code>POST /api/wallet/rpc</code>):</strong>{" "}
                Scans up to <code>2</code> enhanced transaction pages (<code>100</code> tx/page) for
                the target address, computes closed swap round-trips against SOL/WSOL/USDC/USDT,
                reports <code>sampledWinRatePercent</code>, and caches results for{" "}
                <code>5 minutes</code> (max <code>200</code> entries).
              </li>
              <li>
                <strong>Read-Only Wallet Sign-In:</strong> <code>GET /api/wallet/sign-in</code>{" "}
                issues a challenge nonce; <code>POST /api/wallet/sign-in</code> verifies a Base64
                Ed25519 signature without submitting any Solana transaction.
              </li>
            </ul>
            <div className="gb-callout tip">
              <span>✓</span>
              <p>
                <strong>Valid addresses only:</strong> All wallet routes enforce canonical Solana
                Base58 validation (<code>32–44</code> characters) and reject malformed inputs with{" "}
                <code>HTTP 400</code>.
              </p>
            </div>
          </section>

          <section className="gb-sec" id="architecture">
            <h2>
              Snapshot Pipeline &amp; Flow
              <a className="gb-anchor" href="#architecture" aria-label="Anchor Architecture">
                #
              </a>
            </h2>
            <p className="gb-lead">
              Request-time traffic never hits CoinGecko directly. Snapshots are built out-of-band,
              validated against strict runtime contracts, and served atomically from{" "}
              <code>SNAPSHOT_PATH</code>.
            </p>
            <figure className="gb-diagram">
              <svg viewBox="0 0 760 150" role="img" aria-label="The House offline snapshot and read API flow">
                <rect x="10" y="28" width="160" height="92" rx="12" fill="rgba(255,150,64,0.08)" stroke="rgba(255,150,64,0.45)" />
                <text x="90" y="60" textAnchor="middle" fill="#f7f1e8" fontSize="13" fontWeight="700">CoinGecko Onchain</text>
                <text x="90" y="80" textAnchor="middle" fill="#c9b8a6" fontSize="11">megafilter · top_traders</text>
                <text x="90" y="96" textAnchor="middle" fill="#c9b8a6" fontSize="11">OHLCV · top holders</text>

                <line x1="170" y1="74" x2="205" y2="74" stroke="#ff9640" strokeWidth="2" />
                <polygon points="205,69 215,74 205,79" fill="#ff9640" />

                <rect x="215" y="28" width="165" height="92" rx="12" fill="rgba(247,241,232,0.04)" stroke="rgba(241,218,201,0.28)" />
                <text x="297" y="60" textAnchor="middle" fill="#f7f1e8" fontSize="13" fontWeight="700">Snapshot Validator</text>
                <text x="297" y="80" textAnchor="middle" fill="#c9b8a6" fontSize="11">parseHouseSnapshot(v2)</text>
                <text x="297" y="96" textAnchor="middle" fill="#c9b8a6" fontSize="11">latest.json or fixture</text>

                <line x1="380" y1="74" x2="415" y2="74" stroke="#ff9640" strokeWidth="2" />
                <polygon points="415,69 425,74 415,79" fill="#ff9640" />

                <rect x="425" y="28" width="160" height="92" rx="12" fill="rgba(90,214,149,0.08)" stroke="rgba(90,214,149,0.45)" />
                <text x="505" y="60" textAnchor="middle" fill="#f7f1e8" fontSize="13" fontWeight="700">Next.js Read API</text>
                <text x="505" y="80" textAnchor="middle" fill="#c9b8a6" fontSize="11">/api/watchlist · /tokens</text>
                <text x="505" y="96" textAnchor="middle" fill="#c9b8a6" fontSize="11">/weekly · /wallet/[addr]</text>

                <line x1="585" y1="74" x2="620" y2="74" stroke="#5ad695" strokeWidth="2" />
                <polygon points="620,69 630,74 620,79" fill="#5ad695" />

                <rect x="630" y="28" width="120" height="92" rx="12" fill="rgba(247,241,232,0.04)" stroke="rgba(241,218,201,0.28)" />
                <text x="690" y="60" textAnchor="middle" fill="#f7f1e8" fontSize="13" fontWeight="700">Consumers</text>
                <text x="690" y="80" textAnchor="middle" fill="#c9b8a6" fontSize="11">Web · Swagger</text>
                <text x="690" y="96" textAnchor="middle" fill="#c9b8a6" fontSize="11">SDK · MCP</text>
              </svg>
              <figcaption>
                Snapshot refresh pipeline decoupled from request-time REST, SDK, and MCP traffic.
              </figcaption>
            </figure>
          </section>

          <section className="gb-sec" id="qualification">
            <h2>
              Qualification &amp; Exclusions
              <a className="gb-anchor" href="#qualification" aria-label="Anchor Qualification">
                #
              </a>
            </h2>
            <p className="gb-lead">
              A wallet enters the qualified repeat-winner cohort only when all deterministic checks
              pass inside the same snapshot window:
            </p>
            <ul>
              <li>
                <strong>Minimum Positive Distinct Mints:</strong> <code>positiveTokenCount &ge; 3</code>{" "}
                for the default dashboard screen (evaluated alongside <code>N = 2</code> and{" "}
                <code>N = 5</code> sensitivity views on <Link href="/methodology">/methodology</Link>).
              </li>
              <li>
                <strong>Positive Realized Aggregate PnL:</strong> <code>realizedPnlUsd &gt; 0</code>{" "}
                under the snapshot&apos;s realized-trade PnL accounting.
              </li>
              <li>
                <strong>Infrastructure &amp; Automation Filtering:</strong> Market-making, MEV,
                router/infrastructure, and unsupported automated accounts are excluded from
                qualified trader evidence (<code>schemaVersion: 2</code>).
              </li>
              <li>
                <strong>Statistical Outlier Holdback:</strong>{" "}
                <strong>{summary.excludedOutliers}</strong> wallet(s) exceeding the outlier
                threshold in the current snapshot are withheld from rankings and wallet evidence
                pending independent verification.
              </li>
            </ul>
          </section>

          <section className="gb-sec" id="coverage">
            <h2>
              Coverage &amp; Boundaries
              <a className="gb-anchor" href="#coverage" aria-label="Anchor Coverage">
                #
              </a>
            </h2>
            <p className="gb-lead">
              Every API and UI response exposes provenance (<code>generatedAt</code>,{" "}
              <code>source</code>, <code>analysisWindow</code>, and <code>coverage</code>) so
              incomplete provider endpoints are never hidden or interpolated.
            </p>
            <div className="gb-table-wrap">
              <table className="gb-table">
                <thead>
                  <tr>
                    <th>Metric / Dimension</th>
                    <th>Current Snapshot Status</th>
                    <th>Behavior When Missing</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Snapshot Provenance</td>
                    <td>
                      <code>{summary.source}</code> ({summary.generatedAt})
                    </td>
                    <td>Falls back to checked-in fixture if <code>SNAPSHOT_PATH</code> is absent.</td>
                  </tr>
                  <tr>
                    <td>OHLCV Coverage</td>
                    <td>
                      <strong>{summary.ohlcvCount}/{summary.tokenCount}</strong> tokens
                    </td>
                    <td>Tokens without candles show unavailable rather than synthetic series.</td>
                  </tr>
                  <tr>
                    <td>Top-Holder Snapshots</td>
                    <td>
                      <strong>{summary.topHoldersCount}/{summary.tokenCount}</strong> tokens ({summary.holderShareCount} with share sum)
                    </td>
                    <td>Empty holder lists remain empty and unlabelled.</td>
                  </tr>
                  <tr>
                    <td>House-Sold %</td>
                    <td>
                      <strong>{summary.houseSoldCount}/{summary.tokenCount}</strong> tokens
                    </td>
                    <td>Remains <code>null</code> unless explicitly present in the snapshot.</td>
                  </tr>
                  <tr>
                    <td>Snapshot Win Rate</td>
                    <td>
                      <code>null</code> across snapshots
                    </td>
                    <td>Full denominator is unavailable offline; use on-click RPC for closed swaps.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="gb-sec" id="rest-api">
            <h2>
              REST API &amp; Swagger / OpenAPI
              <a className="gb-anchor" href="#rest-api" aria-label="Anchor REST API">
                #
              </a>
            </h2>
            <p className="gb-lead">
              Explore and test every endpoint interactively in <a href="/api/docs">Swagger UI</a> (
              <code>/api/docs</code>) or fetch the OpenAPI 3.0.3 schema at{" "}
              <a href="/api/docs/json">/api/docs/json</a>.
            </p>
            <div className="gb-table-wrap">
              <table className="gb-table">
                <thead>
                  <tr>
                    <th>Method &amp; Path</th>
                    <th>Auth / Metering</th>
                    <th>Purpose</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><code>GET /api/health</code></td>
                    <td>Public</td>
                    <td>Service status plus active snapshot availability, timestamp, and source.</td>
                  </tr>
                  <tr>
                    <td><code>GET /api/watchlist</code></td>
                    <td>Optional API Key</td>
                    <td>Qualified repeat winners (<code>?limit=1..50&amp;sort=recurrence|pnl</code>).</td>
                  </tr>
                  <tr>
                    <td><code>GET /api/tokens</code></td>
                    <td>Optional API Key</td>
                    <td>Paginated token evidence (<code>?search=&amp;page=&amp;pageSize=1..100</code>).</td>
                  </tr>
                  <tr>
                    <td><code>GET /api/weekly</code></td>
                    <td>Optional API Key</td>
                    <td>Repeat-winner summary, top-trader profit share, coverage gaps, limitations.</td>
                  </tr>
                  <tr>
                    <td><code>GET /api/wallet/&#123;address&#125;</code></td>
                    <td>Optional API Key</td>
                    <td>Wallet verdict, snapshot metadata, and per-token overlap evidence.</td>
                  </tr>
                  <tr>
                    <td><code>POST /api/wallet/check</code></td>
                    <td>Public (512B cap)</td>
                    <td>Evaluate a Solana address against the published snapshot.</td>
                  </tr>
                  <tr>
                    <td><code>POST /api/wallet/rpc</code></td>
                    <td>Public (512B cap)</td>
                    <td>On-click live Solana RPC inspection of closed swap round-trips (5m cache).</td>
                  </tr>
                  <tr>
                    <td><code>GET /api/wallet/share</code></td>
                    <td>Public</td>
                    <td>Shareable verdict summary payload for a wallet address.</td>
                  </tr>
                  <tr>
                    <td><code>GET/POST /api/wallet/sign-in</code></td>
                    <td>Read-only Ed25519</td>
                    <td>Issue challenge nonce and verify read-only Base64 signature.</td>
                  </tr>
                  <tr>
                    <td><code>GET /api/docs</code> · <code>/api/docs/json</code></td>
                    <td>Public</td>
                    <td>Interactive Swagger UI HTML and OpenAPI 3.0.3 JSON specification.</td>
                  </tr>
                  <tr>
                    <td><code>/api/billing/*</code></td>
                    <td>Public / SIWS Cookie</td>
                    <td>SIWS auth, Mainnet USDC blockhash/intent/confirm, and API key management.</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <CodeBlock
              label="Fetch OpenAPI specification and tokens"
              code={`curl -s https://the-house.sieralabs.com/api/docs/json | jq '.paths | keys'
curl -s "https://the-house.sieralabs.com/api/tokens?search=${summary.sampleTokenId}&pageSize=5" \\
  -H "X-API-Key: th_live_your_key_here"`}
            />
          </section>

          <section className="gb-sec" id="sdk">
            <h2>
              TypeScript SDK
              <a className="gb-anchor" href="#sdk" aria-label="Anchor TypeScript SDK">
                #
              </a>
            </h2>
            <p className="gb-lead">
              Install <code>@sieralabsthehouse/sdk</code> for typed browser or Node.js access to the
              four public read endpoints. Defaults to{" "}
              <code>https://the-house.sieralabs.com</code>.
            </p>
            <CodeBlock
              label="SDK install and usage"
              code={`npm install @sieralabsthehouse/sdk

import { createHouseClient } from "@sieralabsthehouse/sdk";

const house = createHouseClient();
const { wallets } = await house.watchlist();
const walletReport = await house.wallet("${summary.sampleWallet}");`}
            />
          </section>

          <section className="gb-sec" id="mcp">
            <h2>
              MCP Server
              <a className="gb-anchor" href="#mcp" aria-label="Anchor MCP Server">
                #
              </a>
            </h2>
            <p className="gb-lead">
              <code>@sieralabsthehouse/mcp</code> runs a newline-delimited JSON-RPC stdio server
              (MCP protocol versions <code>2025-06-18</code> and <code>2024-11-05</code>) exposing{" "}
              <code>watchlist</code>, <code>tokens</code>, <code>weekly</code>, and{" "}
              <code>wallet</code> tools.
            </p>
            <CodeBlock
              label="MCP client configuration"
              code={`{
  "mcpServers": {
    "the-house": {
      "command": "npx",
      "args": ["@sieralabsthehouse/mcp"],
      "env": {
        "HOUSE_BASE_URL": "https://the-house.sieralabs.com"
      }
    }
  }
}`}
            />
          </section>

          <section className="gb-sec" id="billing">
            <h2>
              API Tiers &amp; USDC Billing
              <a className="gb-anchor" href="#billing" aria-label="Anchor Billing">
                #
              </a>
            </h2>
            <p className="gb-lead">
              Metered endpoints accept keys via <code>X-API-Key</code> or{" "}
              <code>Authorization: Bearer th_live_...</code> and return{" "}
              <code>X-House-Tier</code> plus <code>X-RateLimit-*</code> response headers.
            </p>
            <div className="gb-table-wrap">
              <table className="gb-table">
                <thead>
                  <tr>
                    <th>Tier</th>
                    <th>Price</th>
                    <th>Rate Limit</th>
                    <th>Monthly Quota</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><code>explorer</code> (Explorer)</td>
                    <td>Free</td>
                    <td>30 RPM</td>
                    <td>10,000 requests</td>
                  </tr>
                  <tr>
                    <td><code>pro_trial</code> (Pro 14-Day Trial)</td>
                    <td>Free (14 days, once/wallet)</td>
                    <td>300 RPM</td>
                    <td>50,000 requests</td>
                  </tr>
                  <tr>
                    <td><code>pro</code> (Pro API)</td>
                    <td>10 USDC / 30 days</td>
                    <td>300 RPM</td>
                    <td>100,000 requests</td>
                  </tr>
                  <tr>
                    <td><code>institutional</code> (Institutional)</td>
                    <td>50 USDC / 30 days</td>
                    <td>1,500 RPM</td>
                    <td>2,000,000 requests</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>
              Billing uses Sign-In With Solana (<code>/api/billing/auth/challenge</code> &rarr;{" "}
              <code>/api/billing/auth/verify</code> setting an <code>HttpOnly</code> session
              cookie), Mainnet USDC intent creation (<code>POST /api/billing/intent</code>), and
              on-chain transfer verification (<code>POST /api/billing/confirm</code>). Each wallet
              may hold up to <code>5</code> active keys simultaneously.
            </p>
          </section>

          <section className="gb-sec" id="faq">
            <h2>
              FAQ &amp; Verification Limits
              <a className="gb-anchor" href="#faq" aria-label="Anchor FAQ">
                #
              </a>
            </h2>
            <h3>Why is snapshot win rate null while live RPC shows a sampled win rate?</h3>
            <p>
              CoinGecko top-trader records highlight positive realized pool rows without complete
              losing-swap denominators, so snapshot <code>winRatePercent</code> stays{" "}
              <code>null</code>. On-click live Solana RPC inspection scans up to 200 recent
              wallet transactions and pairs closed buys vs sells against SOL/WSOL/USDC/USDT.
            </p>
            <h3>Does The House ever request transaction signing for dashboard browsing?</h3>
            <p>
              No. Browsing, tracing wallets, and inspecting tokens are completely read-only. Wallet
              signatures are only used for read-only SIWS authentication or when a developer
              explicitly chooses to pay for a Pro/Institutional API pass on Solana Mainnet via USDC.
            </p>
            <h3>How do I inspect the full schema interactively?</h3>
            <p>
              Visit <a href="/api/docs">/api/docs</a> for interactive Swagger UI (with{" "}
              <em>Try it out</em> enabled) or <a href="/api/docs/json">/api/docs/json</a> for the
              raw OpenAPI 3.0.3 document.
            </p>
          </section>

          <div className="gb-footer-wrap">
            <SiteFooter sourceText={summary.sourceText} analysisWindow={summary.analysisWindow} />
          </div>
        </main>
      </div>
    </div>
  );
}
