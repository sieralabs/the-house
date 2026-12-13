"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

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
  const methodologyActive = routePath === "/methodology";
  const sdkMcpActive = routePath === "/sdk-mcp";
  const docsActive = routePath === "/docs";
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
            <Link
              className={methodologyActive ? "active" : undefined}
              href="/methodology"
            >
              Methodology
            </Link>
            <Link
              className={sdkMcpActive ? "active" : undefined}
              href="/sdk-mcp"
            >
              SDK / MCP
            </Link>
            <Link
              className={docsActive ? "active" : undefined}
              href="/docs"
            >
              Docs
            </Link>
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
            <span className="data-badge" title="Snapshot source status">
              <span className="live-dot" aria-hidden="true" />
              {sourceText}
            </span>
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
