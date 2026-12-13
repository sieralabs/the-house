"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type HomeSectionKey = "workspace" | "check" | "tokens" | "pricing";

const HASH_TO_SECTION: Record<string, HomeSectionKey> = {
  "#overview": "workspace",
  "#workspace": "workspace",
  "#leaderboard": "workspace",
  "#analytics": "workspace",
  "#wallet-check": "check",
  "#tokens": "tokens",
  "#pricing": "pricing",
};

export function NavbarDock({
  sourceText,
  isHome = false,
  activePath = "/",
}: {
  sourceText: string;
  isHome?: boolean;
  activePath?: string;
}) {
  const pathname = usePathname();
  const prefix = isHome ? "" : "/";
  const [homeSection, setHomeSection] = useState<HomeSectionKey>("workspace");
  const [pinnedMenuPath, setPinnedMenuPath] = useState<string | null>(null);
  const [hoverMenuPath, setHoverMenuPath] = useState<string | null>(null);
  const docsPinned = pinnedMenuPath === pathname;
  const docsMenuOpen = docsPinned || hoverMenuPath === pathname;
  const megaRef = useRef<HTMLDivElement>(null);
  const docsTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!docsMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (megaRef.current && !megaRef.current.contains(e.target as Node)) {
        setPinnedMenuPath(null);
        setHoverMenuPath(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        const hadFocusInside =
          megaRef.current !== null &&
          document.activeElement !== null &&
          megaRef.current.contains(document.activeElement);
        setPinnedMenuPath(null);
        setHoverMenuPath(null);
        if (hadFocusInside) docsTriggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [docsMenuOpen]);

  // Always reset viewport scroll cleanly to top (y=0) on cross-route navigation
  useEffect(() => {
    if (typeof window === "undefined" || window.location.hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    const raf = window.requestAnimationFrame(() => {
      if (!window.location.hash) {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [pathname]);

  useEffect(() => {
    if (!isHome) return;

    const syncFromHash = () => {
      const mapped = HASH_TO_SECTION[window.location.hash];
      if (mapped) setHomeSection(mapped);
    };

    const syncFromScroll = () => {
      if (window.scrollY < 220) {
        setHomeSection("workspace");
        return;
      }
      if (
        window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - 48
      ) {
        setHomeSection("pricing");
        return;
      }
      // Match exact vertical DOM order on `/` top-to-bottom so mobile dock never bounces
      const candidates: Array<{ key: HomeSectionKey; id: string }> = [
        { key: "pricing", id: "pricing" },
        { key: "tokens", id: "tokens" },
        { key: "check", id: "wallet-check" },
        { key: "workspace", id: "workspace" },
      ];
      const probeY = window.scrollY + Math.round(window.innerHeight * 0.36);
      for (const candidate of candidates) {
        const el = document.getElementById(candidate.id);
        if (!el) continue;
        const top = el.getBoundingClientRect().top + window.scrollY;
        if (probeY >= top) {
          setHomeSection(candidate.key);
          return;
        }
      }
      setHomeSection("workspace");
    };

    const rafId = window.requestAnimationFrame(() => {
      syncFromHash();
      syncFromScroll();
    });

    window.addEventListener("hashchange", syncFromHash);
    window.addEventListener("scroll", syncFromScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("hashchange", syncFromHash);
      window.removeEventListener("scroll", syncFromScroll);
    };
  }, [isHome]);

  const routePath = pathname || activePath;
  const workspaceActive = isHome
    ? homeSection === "workspace"
    : routePath === "/";
  const checkActive = isHome
    ? homeSection === "check"
    : routePath.startsWith("/wallet");
  const tokensActive = isHome
    ? homeSection === "tokens"
    : routePath.startsWith("/token");
  const weeklyActive = routePath === "/weekly";
  const docsHubActive =
    routePath === "/docs" ||
    routePath === "/methodology" ||
    routePath === "/sdk-mcp" ||
    routePath === "/pitch";
  const pricingActive = isHome
    ? homeSection === "pricing"
    : routePath === "/pricing";

  const workspaceHref = isHome ? "#workspace" : "/";

  function scrollToSection(id: string, key: HomeSectionKey) {
    setHomeSection(key);
    if (typeof document === "undefined") return;
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <>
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
              The House<span className="brand-dot">.</span>
            </span>
          </Link>

          <nav className="primary-nav" aria-label="Primary navigation">
            <a
              className={workspaceActive ? "active" : undefined}
              href={workspaceHref}
              onClick={
                isHome
                  ? (e) => {
                      e.preventDefault();
                      scrollToSection("workspace", "workspace");
                    }
                  : undefined
              }
            >
              Workspace
            </a>
            <a
              className={tokensActive ? "active" : undefined}
              href={`${prefix}#tokens`}
              onClick={
                isHome
                  ? (e) => {
                      e.preventDefault();
                      scrollToSection("tokens", "tokens");
                    }
                  : undefined
              }
            >
              Tokens
            </a>
            <Link
              className={weeklyActive ? "active" : undefined}
              href="/weekly"
            >
              Weekly report
            </Link>
            <div
              ref={megaRef}
              className={`nav-mega-wrap${docsMenuOpen ? " open" : ""}`}
              onMouseEnter={() => setHoverMenuPath(pathname)}
              onMouseLeave={() => {
                if (
                  megaRef.current &&
                  document.activeElement &&
                  megaRef.current.contains(document.activeElement)
                ) {
                  return;
                }
                setHoverMenuPath(null);
              }}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) {
                  setPinnedMenuPath(null);
                  setHoverMenuPath(null);
                }
              }}
            >
              <button
                ref={docsTriggerRef}
                type="button"
                className={`nav-mega-trigger${docsHubActive ? " active" : ""}`}
                aria-expanded={docsMenuOpen}
                aria-controls="docs-mega-panel"
                onClick={() => {
                  if (docsPinned) {
                    setPinnedMenuPath(null);
                    setHoverMenuPath(null);
                  } else {
                    setPinnedMenuPath(pathname);
                  }
                }}
              >
                <span>Docs</span>
                <svg
                  width="11"
                  height="11"
                  viewBox="0 0 12 12"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 4.5 6 7.5 9 4.5" />
                </svg>
              </button>
              <div
                id="docs-mega-panel"
                className="nav-mega-panel"
                aria-label="Documentation and developer resources"
              >
                <div className="nav-mega-col">
                  <div className="nav-mega-label">Documentation</div>
                  <Link
                    href="/docs"
                    className={routePath === "/docs" ? "active" : undefined}
                    onClick={() => {
                      setPinnedMenuPath(null);
                      setHoverMenuPath(null);
                    }}
                  >
                    <strong>Technical Handbook</strong>
                    <span>GitBook guide, repeat-winner rules, and snapshot bounds</span>
                  </Link>
                  <Link
                    href="/methodology"
                    className={routePath === "/methodology" ? "active" : undefined}
                    onClick={() => {
                      setPinnedMenuPath(null);
                      setHoverMenuPath(null);
                    }}
                  >
                    <strong>Methodology &amp; Limits</strong>
                    <span>N = 2 / 3 / 5 sensitivity and exclusion criteria</span>
                  </Link>
                  <Link
                    href="/pitch"
                    className={routePath === "/pitch" ? "active" : undefined}
                    onClick={() => {
                      setPinnedMenuPath(null);
                      setHoverMenuPath(null);
                    }}
                  >
                    <strong>Pitch Deck</strong>
                    <span>Fixed 16:9 presentation slides &amp; speaker notes</span>
                  </Link>
                </div>
                <div className="nav-mega-col">
                  <div className="nav-mega-label">Developers &amp; API</div>
                  <Link
                    href="/dashboard"
                    className={routePath === "/dashboard" ? "active" : undefined}
                    onClick={() => {
                      setPinnedMenuPath(null);
                      setHoverMenuPath(null);
                    }}
                  >
                    <strong>API Keys Console</strong>
                    <span>Ed25519 SIWS login, 14-day trial &amp; Mainnet USDC billing</span>
                  </Link>
                  <Link
                    href="/sdk-mcp"
                    className={routePath === "/sdk-mcp" ? "active" : undefined}
                    onClick={() => {
                      setPinnedMenuPath(null);
                      setHoverMenuPath(null);
                    }}
                  >
                    <strong>SDK &amp; MCP</strong>
                    <span>@sieralabsthehouse/sdk, MCP stdio tools, live playground</span>
                  </Link>
                  <a
                    href="/api/docs"
                    onClick={() => {
                      setPinnedMenuPath(null);
                      setHoverMenuPath(null);
                    }}
                  >
                    <strong>Swagger UI (OpenAPI)</strong>
                    <span>Interactive REST endpoints with live Try it out</span>
                  </a>
                  <a
                    href="/api/docs/json"
                    onClick={() => {
                      setPinnedMenuPath(null);
                      setHoverMenuPath(null);
                    }}
                  >
                    <strong>OpenAPI 3.0.3 JSON</strong>
                    <span>Machine-readable schema for all 20 API routes</span>
                  </a>
                </div>
              </div>
            </div>
            <a
              className={pricingActive ? "active" : undefined}
              href={isHome ? "#pricing" : "/pricing"}
              onClick={
                isHome
                  ? (e) => {
                      e.preventDefault();
                      scrollToSection("pricing", "pricing");
                    }
                  : undefined
              }
            >
              Pricing
            </a>
          </nav>

          <div className="topbar-right">
            <Link
              className="data-badge"
              href="/dashboard"
              aria-current={routePath === "/dashboard" ? "page" : undefined}
              title={`Open API Keys & USDC Dashboard (${sourceText})`}
            >
              <span className="live-dot" aria-hidden="true" />
              API Dashboard
            </Link>
            <a
              className="nav-cta-btn"
              href={`${prefix}#wallet-check`}
              onClick={
                isHome
                  ? (e) => {
                      e.preventDefault();
                      scrollToSection("wallet-check", "check");
                    }
                  : undefined
              }
            >
              Trace Wallet
            </a>
          </div>
        </div>
      </header>

      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        <a
          className={`mobile-bottom-item${workspaceActive ? " active" : ""}`}
          href={workspaceHref}
          aria-current={workspaceActive ? "page" : undefined}
          onClick={
            isHome
              ? (e) => {
                  e.preventDefault();
                  scrollToSection("workspace", "workspace");
                }
              : undefined
          }
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="3" width="7" height="7" rx="1.5" />
            <rect x="14" y="3" width="7" height="7" rx="1.5" />
            <rect x="3" y="14" width="7" height="7" rx="1.5" />
            <rect x="14" y="14" width="7" height="7" rx="1.5" />
          </svg>
          <span>Workspace</span>
        </a>
        <a
          className={`mobile-bottom-item${checkActive ? " active" : ""}`}
          href={`${prefix}#wallet-check`}
          aria-current={checkActive ? "location" : undefined}
          onClick={
            isHome
              ? (e) => {
                  e.preventDefault();
                  scrollToSection("wallet-check", "check");
                }
              : undefined
          }
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <span>Check</span>
        </a>
        <a
          className={`mobile-bottom-item${tokensActive ? " active" : ""}`}
          href={`${prefix}#tokens`}
          aria-current={tokensActive ? "location" : undefined}
          onClick={
            isHome
              ? (e) => {
                  e.preventDefault();
                  scrollToSection("tokens", "tokens");
                }
              : undefined
          }
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="8.5" />
            <path d="M12 7.5v9M8.5 12h7" />
          </svg>
          <span>Tokens</span>
        </a>
        <Link
          className={`mobile-bottom-item${weeklyActive ? " active" : ""}`}
          href="/weekly"
          aria-current={weeklyActive ? "page" : undefined}
          title="Weekly evidence report (/weekly)"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 19V5M9 19v-6M14 19v-9M19 19v-4" />
          </svg>
          <span>Report ↗</span>
        </Link>
        <a
          className={`mobile-bottom-item${pricingActive ? " active" : ""}`}
          href={isHome ? "#pricing" : "/pricing"}
          aria-current={pricingActive ? (isHome ? "location" : "page") : undefined}
          onClick={
            isHome
              ? (e) => {
                  e.preventDefault();
                  scrollToSection("pricing", "pricing");
                }
              : undefined
          }
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
          </svg>
          <span>Pricing</span>
        </a>
      </nav>
    </>
  );
}
