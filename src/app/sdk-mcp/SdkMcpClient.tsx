"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ApiPlayground } from "@/components/ApiPlayground";
import { SiteFooter } from "@/components/SiteChrome";
import { useSectionScrollSpy } from "@/components/useSectionScrollSpy";

export interface SdkMcpSummary {
  source: "fixture" | "coingecko";
  sourceText: string;
  generatedAt: string;
  analysisWindow: string;
  tokenCount: number;
  usableOhlcv: number;
  topHolders: number;
  houseSold: number;
  holderShareCount: number;
  sampleWallet: string;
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

export const SDK_MCP_NAV_GROUPS: NavGroup[] = [
  {
    title: "Public Interfaces",
    items: [
      { id: "api-endpoints", label: "Read-Only REST API", keywords: "api watchlist tokens weekly wallet check rpc" },
      { id: "typescript-sdk", label: "TypeScript SDK", keywords: "@sieralabsthehouse/sdk createHouseClient npm" },
      { id: "mcp-server", label: "MCP Server", keywords: "@sieralabsthehouse/mcp stdio json-rpc tools" },
    ],
  },
  {
    title: "Verification & Testing",
    items: [
      { id: "boundaries", label: "Data Boundaries & Coverage", keywords: "winRatePercent null ohlcv holders house sold" },
      { id: "playground", label: "Interactive API Playground", keywords: "test live response curl sdk swagger" },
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

export default function SdkMcpClient({ summary }: { summary: SdkMcpSummary }) {
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState("api-endpoints");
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

  const sectionIds = useMemo(
    () => SDK_MCP_NAV_GROUPS.flatMap((g) => g.items.map((i) => i.id)),
    [],
  );
  useSectionScrollSpy(sectionIds, setActiveId);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SDK_MCP_NAV_GROUPS;
    return SDK_MCP_NAV_GROUPS.map((g) => ({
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
            <span className="gb-badge">SDK / MCP</span>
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
                setMenuOpen(next.trim().length > 0);
              }}
              placeholder="Filter SDK / MCP docs..."
              aria-label="Filter SDK and MCP documentation"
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
            <Link className="gb-pill-link" href="/docs">
              Handbook
            </Link>
            <a className="gb-pill-link" href="/api/docs">
              Swagger UI
            </a>
            <Link className="gb-pill-link" href="/pitch">
              Pitch Deck
            </Link>
            <Link className="gb-pill-link primary" href="/">
              ← Workspace
            </Link>
          </div>
        </div>
      </header>

      <div className="gb-shell">
        <aside className={`gb-side ${menuOpen ? "open" : ""}`} aria-label="SDK and MCP navigation">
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
              Public Read API · TypeScript SDK · MCP Server
            </span>
            <h1>
              Build on the <span className="accent">same snapshot.</span>
            </h1>
            <p>
              All public interfaces read the validated server snapshot without calling CoinGecko at
              request time, without requesting private keys, and without inventing unsupported
              fields.
            </p>

            <div className="gb-hero-cta">
              <a className="gb-pill-link primary" href="#playground">
                Try Live Playground ↓
              </a>
              <a className="gb-pill-link" href="/api/docs">
                Open Swagger UI (/api/docs) ↗
              </a>
              <a className="gb-pill-link" href="/api/docs/json">
                OpenAPI 3.0.3 JSON ↗
              </a>
            </div>

            <div className="gb-cards">
              <a className="gb-card" href="#api-endpoints">
                <b>1. REST Endpoints{"\u00A0"}→</b>
                <span>Watchlist, tokens, weekly report, and wallet verdicts with provenance.</span>
              </a>
              <a className="gb-card" href="#typescript-sdk">
                <b>2. @sieralabsthehouse/sdk{"\u00A0"}→</b>
                <span>Typed browser &amp; Node client defaulting to <span className="gb-nowrap">the-house.sieralabs.com</span>.</span>
              </a>
              <a className="gb-card" href="#mcp-server">
                <b>3. MCP Server{"\u00A0"}→</b>
                <span>Remote Streamable HTTP (/api/mcp) &amp; stdio server with 5 read-only tools.</span>
              </a>
              <a className="gb-card" href="#playground">
                <b>4. Live Playground{"\u00A0"}→</b>
                <span>Test live endpoints and inspect cURL + SDK snippets interactively.</span>
              </a>
            </div>
          </section>

          <section className="gb-sec" id="api-endpoints">
            <h2>
              Read-Only REST API
              <a className="gb-anchor" href="#api-endpoints" aria-label="Anchor REST API">
                #
              </a>
            </h2>
            <p className="gb-lead">
              Every response carries <code>generatedAt</code>, <code>source</code>,{" "}
              <code>analysisWindow</code>, and <code>coverage</code>. Optional API keys (
              <code>X-API-Key</code> or <code>Authorization: Bearer th_live_...</code>) raise rate
              and monthly limits.
            </p>
            <div className="gb-table-wrap">
              <table className="gb-table">
                <thead>
                  <tr>
                    <th>Endpoint</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><code>GET /api/watchlist</code></td>
                    <td>Qualified repeat-winner rows (<code>N &ge; 3</code>, <code>?limit=1..50&amp;sort=recurrence|pnl</code>).</td>
                  </tr>
                  <tr>
                    <td><code>GET /api/tokens</code></td>
                    <td>Token evidence with case-insensitive search and pagination (<code>?search=&amp;page=&amp;pageSize=1..100</code>).</td>
                  </tr>
                  <tr>
                    <td><code>GET /api/weekly</code></td>
                    <td>Weekly evidence report, top-trader profit share, summarized coverage gaps, and limitations.</td>
                  </tr>
                  <tr>
                    <td><code>GET /api/wallet/&#123;address&#125;</code></td>
                    <td>Snapshot wallet verdict (<code>qualified-exit-liquidity</code>, <code>not-qualified</code>, <code>insufficient-data</code>) and overlap rows.</td>
                  </tr>
                  <tr>
                    <td><code>POST /api/wallet/rpc</code></td>
                    <td>On-click live Solana RPC inspection of closed swap round-trips (5m server cache).</td>
                  </tr>
                  <tr>
                    <td><code>POST /api/mcp</code></td>
                    <td>Zero-install remote Streamable HTTP MCP JSON-RPC endpoint (<code>2025-06-18</code> / <code>2024-11-05</code>).</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="gb-sec" id="typescript-sdk">
            <h2>
              TypeScript SDK
              <a className="gb-anchor" href="#typescript-sdk" aria-label="Anchor TypeScript SDK">
                #
              </a>
            </h2>
            <p className="gb-lead">
              Package: <code>@sieralabsthehouse/sdk</code>. Defaults to{" "}
              <code>https://the-house.sieralabs.com</code> and exposes typed{" "}
              <code>watchlist()</code>, <code>tokens()</code>, <code>weekly()</code>, and{" "}
              <code>wallet(address)</code> methods.
            </p>
            <CodeBlock
              label="TypeScript SDK example"
              code={`npm install @sieralabsthehouse/sdk

import { createHouseClient } from "@sieralabsthehouse/sdk";

const house = createHouseClient();
const { wallets } = await house.watchlist();
const wallet = await house.wallet("${summary.sampleWallet}");`}
            />
          </section>

          <section className="gb-sec" id="mcp-server">
            <h2>
              MCP Server
              <a className="gb-anchor" href="#mcp-server" aria-label="Anchor MCP Server">
                #
              </a>
            </h2>
            <p className="gb-lead">
              Available both as a zero-install Streamable HTTP endpoint (
              <code>POST https://the-house.sieralabs.com/api/mcp</code>) and as a local stdio
              package (<code>@sieralabsthehouse/mcp</code>, MCP <code>2025-06-18</code> /{" "}
              <code>2024-11-05</code>) exposing five read-only tools: <code>watchlist</code>,{" "}
              <code>tokens</code>, <code>weekly</code>, <code>wallet</code>, and{" "}
              <code>wallet_rpc</code>.
            </p>
            <CodeBlock
              label="MCP server usage"
              code={`# Remote HTTP MCP (zero-install for Claude Code / Codex / Cursor)
claude mcp add --transport http the-house https://the-house.sieralabs.com/api/mcp

# Or build & run the stdio server from this repository
npm run mcp:build && HOUSE_BASE_URL=https://the-house.sieralabs.com node mcp/dist/index.js`}
            />
          </section>

          <section className="gb-sec" id="boundaries">
            <h2>
              Data Boundaries &amp; Coverage
              <a className="gb-anchor" href="#boundaries" aria-label="Anchor Data Boundaries">
                #
              </a>
            </h2>
            <p className="gb-lead">
              <code>winRatePercent</code> is always <code>null</code> on snapshots because the
              provider dataset does not include a complete per-wallet losing-swap denominator.
            </p>
            <ul>
              <li>
                <strong>Provenance:</strong> <strong>{summary.sourceText}</strong> (
                <code>{summary.source}</code>), generated{" "}
                <strong className="gb-nowrap">{summary.generatedAt}</strong>,
                window <strong>{summary.analysisWindow}</strong>.
              </li>
              <li>
                <strong>OHLCV Coverage:</strong>{" "}
                <strong>
                  {summary.usableOhlcv}/{summary.tokenCount}
                </strong>{" "}
                tokens.
              </li>
              <li>
                <strong>Top-Holder Snapshots:</strong>{" "}
                <strong>
                  {summary.topHolders}/{summary.tokenCount}
                </strong>{" "}
                tokens ({summary.holderShareCount} with combined share %).
              </li>
              <li>
                <strong>House-Sold %:</strong>{" "}
                <strong>
                  {summary.houseSold}/{summary.tokenCount}
                </strong>{" "}
                tokens (missing coverage remains unavailable, never synthesized).
              </li>
            </ul>
          </section>

          <section className="gb-sec" id="playground">
            <ApiPlayground sampleWallet={summary.sampleWallet} />
          </section>

        </main>
      </div>

      <div className="gb-footer-wrap">
        <SiteFooter
          sourceText={summary.sourceText}
          analysisWindow={summary.analysisWindow}
        />
      </div>
    </div>
  );
}
