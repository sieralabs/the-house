import type { SnapshotSource } from "@/lib/contracts";
import { formatRealizedUsd } from "@/lib/format";
import { API_TIERS } from "@/lib/server/billing/constants";

export interface PitchSnapshotStats {
  validatedTokenCount: number;
  walletsScreened: number;
  qualifiedCount: number;
  excludedOutliers: number;
  outlierThresholdUsd?: number | null;
  ohlcvCount: number;
  topHoldersCount: number;
  houseSoldCount: number;
  labelledCount?: number;
  generatedAt?: string | null;
  source?: SnapshotSource;
  analysisWindow?: string;
  topWallet?: {
    rank: number;
    positiveTokenCount: number;
    realizedPnlUsd: number | null;
  } | null;
}

const DEFAULT_PITCH_SNAPSHOT_STATS: Required<PitchSnapshotStats> = {
  validatedTokenCount: 300,
  walletsScreened: 9386,
  qualifiedCount: 521,
  excludedOutliers: 32,
  outlierThresholdUsd: null,
  ohlcvCount: 257,
  topHoldersCount: 255,
  houseSoldCount: 0,
  labelledCount: 300,
  generatedAt: "2026-12-13T06:10:18.547Z",
  source: "coingecko",
  analysisWindow: "30 days",
  topWallet: {
    rank: 1,
    positiveTokenCount: 36,
    realizedPnlUsd: 1488.42,
  },
};

const fmt = (value: number) => value.toLocaleString("en-US");

export interface PitchStatPill {
  label: string;
  value: string;
  tone?: "ember" | "sage" | "clay" | "neutral";
}

export interface PitchCardItem {
  kicker?: string;
  title: string;
  body: string;
  code?: string;
  tone?: "ember" | "sage" | "clay" | "neutral";
}

export interface PitchScoreRow {
  label: string;
  points: string;
  outcome: string;
  tone: "sage" | "ember" | "clay";
}

export interface PitchBenchmarkChip {
  symbol: string;
  name: string;
  mintShort: string;
  scoreLabel: string;
  verdict: string;
  note: string;
  tone: "sage" | "ember" | "clay";
}

export interface PitchCompareRow {
  capability: string;
  trackers: string;
  explorers: string;
  theHouse: string;
}

export interface PitchSlideBase {
  id: string;
  number: string;
  navLabel: string;
  kicker: string;
  title: string;
  subtitle: string;
  speakerNote: string;
}

export type PitchSlide =
  | (PitchSlideBase & {
      layout: "cover";
      badges: readonly string[];
      highlightProof: {
        label: string;
        headline: string;
        subline: string;
        metric: string;
        metricUnit: string;
        badge: string;
        checks: readonly string[];
      };
      ctaLinks: readonly { label: string; href: string; primary?: boolean }[];
    })
  | (PitchSlideBase & {
      layout: "cards-3";
      cards: readonly PitchCardItem[];
      callout?: { label: string; text: string; tone?: "clay" | "ember" | "sage" };
    })
  | (PitchSlideBase & {
      layout: "scoring";
      weights: readonly PitchScoreRow[];
      benchmarks: readonly PitchBenchmarkChip[];
      formulaNote: string;
    })
  | (PitchSlideBase & {
      layout: "grid-2x2";
      cards: readonly PitchCardItem[];
      bounds: readonly PitchStatPill[];
    })
  | (PitchSlideBase & {
      layout: "api-terminal";
      steps: readonly PitchCardItem[];
      curlCommand: string;
      sampleJson: string;
    })
  | (PitchSlideBase & {
      layout: "pricing-settlement";
      tiers: readonly {
        name: string;
        price: string;
        rpm: string;
        quota: string;
        note: string;
        featured?: boolean;
      }[];
      settlementSteps: readonly string[];
    })
  | (PitchSlideBase & {
      layout: "moat-proof";
      rows: readonly PitchCompareRow[];
      proofMetrics: readonly PitchStatPill[];
    })
  | (PitchSlideBase & {
      layout: "roadmap-cta";
      shipped: readonly PitchCardItem[];
      nextUp: readonly PitchCardItem[];
      actions: readonly { label: string; href: string; external?: boolean; primary?: boolean }[];
    });

export const PITCH_DECK_META = {
  product: "The House by SIERA Labs",
  track: "Superteam × CoinGecko Track",
  url: "https://the-house.sieralabs.com",
  repoUrl: "https://github.com/sieralabs/the-house",
  totalSlides: 10,
} as const;

export function buildPitchSlides(
  stats?: PitchSnapshotStats,
): readonly PitchSlide[] {
  const s: Required<PitchSnapshotStats> = {
    ...DEFAULT_PITCH_SNAPSHOT_STATS,
    ...stats,
    labelledCount:
      stats?.labelledCount ??
      stats?.validatedTokenCount ??
      DEFAULT_PITCH_SNAPSHOT_STATS.labelledCount,
    generatedAt:
      stats?.generatedAt !== undefined
        ? stats.generatedAt
        : DEFAULT_PITCH_SNAPSHOT_STATS.generatedAt,
    source: stats?.source ?? DEFAULT_PITCH_SNAPSHOT_STATS.source,
    analysisWindow:
      stats?.analysisWindow ?? DEFAULT_PITCH_SNAPSHOT_STATS.analysisWindow,
    outlierThresholdUsd:
      stats?.outlierThresholdUsd !== undefined
        ? stats.outlierThresholdUsd
        : DEFAULT_PITCH_SNAPSHOT_STATS.outlierThresholdUsd,
    topWallet:
      stats?.topWallet !== undefined
        ? stats.topWallet
        : DEFAULT_PITCH_SNAPSHOT_STATS.topWallet,
  };
  const pageCount = Math.max(1, Math.ceil(s.validatedTokenCount / 20));
  const tokenUnit = s.validatedTokenCount === 1 ? "token" : "tokens";
  const outlierScope =
    s.outlierThresholdUsd != null
      ? `above ${formatRealizedUsd(s.outlierThresholdUsd)} (Q3 + 3×IQR) outliers withheld`
      : "Q3 + 3×IQR statistical outliers withheld";
  const outlierCutoffNote =
    s.outlierThresholdUsd != null
      ? `> ${formatRealizedUsd(s.outlierThresholdUsd)} (Q3 + 3×IQR)`
      : "Q3 + 3×IQR cutoff";

  return [
  {
    id: "cover",
    number: "01",
    navLabel: "Cover",
    layout: "cover",
    kicker: "SIERA LABS · SUPERTEAM × COINGECKO TRACK",
    title: "separate repeat solana winners from survivorship noise.",
    subtitle:
      "Read-only Solana wallet intelligence powered by deterministic CoinGecko snapshots, cross-token recurrence screening, on-click live RPC closed-swap verification, and Mainnet USDC API billing.",
    badges: ["CoinGecko Onchain + RPC", "N ≥ 3 Repeat-Winner Screen", "SIWS + Mainnet USDC Billing"],
    highlightProof: {
      label: "LATEST SNAPSHOT SCREEN",
      headline: "The House",
      subline: `${fmt(s.validatedTokenCount)} Solana ${tokenUnit} · ${fmt(s.walletsScreened)} wallets screened`,
      metric: fmt(s.qualifiedCount),
      metricUnit: "QUALIFIED",
      badge: `N ≥ 3 positive mints · ${fmt(s.excludedOutliers)} ${outlierScope}`,
      checks: [
        "Positive realized PnL required across ≥ 3 distinct Solana mints",
        "Automated, MEV, and infrastructure wallets excluded in schema v2",
        "Zero custody or blind signing; on-click RPC check verifies closed swaps",
      ],
    },
    ctaLinks: [
      { label: "Open Investigation Workspace →", href: "/", primary: true },
      { label: "Read Docs Handbook", href: "/docs" },
      { label: "OpenAPI / Swagger UI", href: "/api/docs" },
    ],
    speakerNote:
      "Open on the thesis: most Solana smart-money leaderboards cherry-pick one lucky trade or market-maker anomaly. The House enforces deterministic N >= 3 repeat-winner screening plus honest data bounds.",
  },
  {
    id: "problem",
    number: "02",
    navLabel: "Problem",
    layout: "cards-3",
    kicker: "THE RESEARCH PROBLEM",
    title: "single-pool top-trader lists confuse noise with repeatable skill.",
    subtitle:
      "Looking up one winning token on Solana returns hundreds of addresses — most are one-off hits, routers, or unverified survivorship highlights.",
    cards: [
      {
        kicker: "FAILURE 01 · SURVIVORSHIP BIAS",
        title: "One-Token Luck Dominates Leaderboards",
        body: "Point-in-time top-trader feeds surface positive pool rows without testing whether a wallet repeats profitable exits across multiple independent tokens.",
        code: "N = 1 lucky trade != repeatable cohort",
        tone: "clay",
      },
      {
        kicker: "FAILURE 02 · INFRASTRUCTURE NOISE",
        title: "MEV, Bots & Outliers Skew Metrics",
        body: "Market makers, arbitrage routers, and statistical Q3 + 3×IQR outliers distort cohort rankings and top-trader profit share unless explicitly excluded.",
        code: "schemaVersion: 2 · automated exclusion",
        tone: "ember",
      },
      {
        kicker: "FAILURE 03 · FAKE WIN RATES",
        title: "Win Rates Invented Without Losing Swaps",
        body: "Provider top-trader summaries omit losing counterparties. Reporting 100% win rates from incomplete records misleads traders into copy-trading blindness.",
        code: "winRatePercent = null (until RPC round-trips)",
        tone: "clay",
      },
    ],
    callout: {
      label: "DESIGN PRINCIPLE",
      text: "Missing evidence stays missing. The House never fills unsupported fields with synthetic win rates or hidden heuristics.",
      tone: "ember",
    },
    speakerNote:
      "Explain why researchers distrust wallet trackers: single-token luck, bot rows mixed with human traders, and fabricated win-rate badges built on incomplete denominators.",
  },
  {
    id: "solution",
    number: "03",
    navLabel: "Solution",
    layout: "cards-3",
    kicker: "THE HOUSE ARCHITECTURE",
    title: "three deterministic verification layers from snapshot to on-chain rpc.",
    subtitle:
      "Every conclusion traces back to a versioned CoinGecko snapshot and optional on-click Solana RPC transaction parsing.",
    cards: [
      {
        kicker: "GATE 01 · CROSS-TOKEN SCREEN",
        title: "N ≥ 3 Repeat-Winner Qualification",
        body: "Screens thousands of trader records for wallets with positive realized PnL across at least 3 distinct token mints and sensitivity views at N = 2, 3, and 5.",
        code: "qualifiedRepeatWinnerList(snapshot)",
        tone: "sage",
      },
      {
        kicker: "GATE 02 · OVERLAP & CONCENTRATION",
        title: "Cluster Network & Mint Concentration",
        body: "Maps shared token overlap edges between qualified wallets and audits concentration across validated mints, OHLCV coverage, and top-holder share.",
        code: "Entity Overlap SVG · 20/page matrix",
        tone: "ember",
      },
      {
        kicker: "GATE 03 · ON-CLICK LIVE RPC",
        title: "Closed-Swap Verification via Helius RPC",
        body: "When a user opens a wallet, POST /api/wallet/rpc inspects up to 200 recent Solana transactions against SOL/WSOL/USDC/USDT legs with a 5m server cache.",
        code: "POST /api/wallet/rpc (no CG quota hit)",
        tone: "sage",
      },
    ],
    callout: {
      label: "READ-ONLY SECURITY",
      text: "Zero transaction signing required for research. Public API, SDK, MCP, and interactive Swagger UI read the same published server snapshot.",
      tone: "sage",
    },
    speakerNote:
      "Walk through the three gates: offline CoinGecko snapshot filtering (N >= 3), visual overlap & concentration clustering, and quota-safe on-click Helius RPC verification.",
  },
  {
    id: "qualification",
    number: "04",
    navLabel: "Qualification",
    layout: "scoring",
    kicker: "SCREENING RULES & SENSITIVITY",
    title: "deterministic qualification rules with explicit outlier holdbacks.",
    subtitle:
      "Instead of opaque black-box wallet scores, every qualification check and withheld anomaly is documented inline.",
    weights: [
      { label: "Distinct positive mints", points: "N ≥ 3", outcome: "Default repeat-winner threshold (N = 2 / 3 / 5)", tone: "sage" },
      { label: "Aggregate realized PnL", points: "> $0", outcome: "Positive net snapshot realized PnL required", tone: "sage" },
      { label: "Bot / MEV / router filter", points: "EXCLUDE", outcome: "Automated & infra rows stripped in v2 pipeline", tone: "ember" },
      { label: "Statistical Q3 + 3×IQR outliers", points: "WITHHELD", outcome: "Excluded from watchlist & wallet evidence", tone: "clay" },
      { label: "Snapshot winRatePercent", points: "null", outcome: "Never guessed; computed only via on-click RPC", tone: "ember" },
    ],
    formulaNote:
      "All public verdicts return strict enum values: qualified-exit-liquidity, not-qualified, or insufficient-data.",
    benchmarks: [
      {
        symbol: "SCREENED",
        name: "Solana Trader Cohort",
        mintShort: s.analysisWindow,
        scoreLabel: `${fmt(s.walletsScreened)} wallets`,
        verdict: "Universe",
        note: `${fmt(s.validatedTokenCount)} validated ${tokenUnit}`,
        tone: "ember",
      },
      {
        symbol: "QUALIFIED",
        name: "Repeat Winners (N ≥ 3)",
        mintShort: "Non-outlier",
        scoreLabel: `${fmt(s.qualifiedCount)} wallets`,
        verdict: "Active Cohort",
        note: "Ranked by mints & PnL",
        tone: "sage",
      },
      {
        symbol: "HELD BACK",
        name: "Statistical Outliers",
        mintShort: outlierCutoffNote,
        scoreLabel: `${fmt(s.excludedOutliers)} wallets`,
        verdict: "Withheld",
        note: "Excluded from rank #1",
        tone: "clay",
      },
      {
        symbol: "RPC AUDIT",
        name: "On-Click Live Inspection",
        mintShort: "SOL/USDC legs",
        scoreLabel: "≤ 200 txs",
        verdict: "On Demand",
        note: "5-minute server cache",
        tone: "sage",
      },
    ],
    speakerNote:
      `Show judges why transparency beats marketing hype: we explicitly withhold ${fmt(s.excludedOutliers)} ${outlierScope} and show winRatePercent=null until real on-chain round-trips are audited.`,
  },
  {
    id: "coingecko-pipeline",
    number: "05",
    navLabel: "Data Pipeline",
    layout: "grid-2x2",
    kicker: "COINGECKO PRO ONCHAIN + HYBRID RPC",
    title: "decoupled snapshot ingestion protects latency and api quota.",
    subtitle:
      "CoinGecko calls happen out-of-band in an offline worker; user requests stay fast, deterministic, and rate-limit immune.",
    cards: [
      {
        kicker: "OFFLINE INGESTION",
        title: "Megafilter & Top-Trader Windows",
        body: "Collects Solana pool discovery, per-token top-trader cohorts, OHLCV history, and top-holder distributions into a versioned JSON artifact.",
        code: "scripts/refresh-snapshot.mjs",
        tone: "sage",
      },
      {
        kicker: "SCHEMA CONTRACT",
        title: "Strict v2 Runtime Validation",
        body: "parseHouseSnapshot() validates token metrics, provenance, and coverage gaps before serving, falling back to checked-in fixture if absent.",
        code: "parseHouseSnapshot(v2)",
        tone: "ember",
      },
      {
        kicker: "COVERAGE ACCOUNTING",
        title: "Partial Gaps Surfaced Honestly",
        body: `Current snapshot tracks ${fmt(s.ohlcvCount)}/${fmt(s.validatedTokenCount)} OHLCV paths, ${fmt(s.topHoldersCount)}/${fmt(s.validatedTokenCount)} top-holder snapshots, and ${fmt(s.houseSoldCount)}/${fmt(s.validatedTokenCount)} house-sold values — omitted fields stay unavailable.`,
        code: "GET /api/tokens · coverageCounts",
        tone: "neutral",
      },
      {
        kicker: "ON-CLICK HELIUS RPC",
        title: "Zero Wasted Quota at Landing",
        body: "Landing page reads strictly from snapshot. Live Helius enhanced transaction parsing fires only when a user drills into a wallet check.",
        code: "POST /api/wallet/rpc",
        tone: "sage",
      },
    ],
    bounds: [
      { label: "SOLANA TOKENS", value: `${fmt(s.validatedTokenCount)} validated`, tone: "sage" },
      { label: "OHLCV PATHS", value: `${fmt(s.ohlcvCount)} / ${fmt(s.validatedTokenCount)} live`, tone: "ember" },
      { label: "CG CALLS AT VIEW", value: "0 / request", tone: "sage" },
      { label: "RPC CACHE TTL", value: "5 minutes", tone: "neutral" },
    ],
    speakerNote:
      "Highlight the hybrid architecture: zero CoinGecko requests on page loads, deterministic snapshots, plus live Solana RPC verification triggered strictly on click.",
  },
  {
    id: "workspace-ux",
    number: "06",
    navLabel: "Workspace UI",
    layout: "grid-2x2",
    kicker: "INVESTIGATION WORKSPACE",
    title: "built for fast wallet triage across desktop and mobile.",
    subtitle:
      "Inspect repeat-winner clusters, paginated token concentration, and wallet exit evidence in one cohesive dark-mode terminal.",
    cards: [
      {
        kicker: "3-PANEL WORKSPACE",
        title: "Watchlist · Overlap Graph · Concentration",
        body: "Sortable N ≥ 3 repeat-winner watchlist, interactive SVG overlap network with hub spotlighting, and token concentration donut telemetry.",
        code: "InvestigationWorkspace.tsx",
        tone: "ember",
      },
      {
        kicker: "PAGINATED ANALYTICS",
        title: "20-Per-Page Token Concentration Matrix",
        body: `Explores all ${fmt(s.validatedTokenCount)} covered ${tokenUnit} 20 per page with numbered pagination aligned alongside shared-mint wallet edges.`,
        code: `${fmt(pageCount)} ${pageCount === 1 ? "page" : "pages"} · ${fmt(s.labelledCount)} labelled ${s.labelledCount === 1 ? "mint" : "mints"}`,
        tone: "sage",
      },
      {
        kicker: "WALLET & TOKEN DRILLDOWN",
        title: "Verdict Cards + On-Chain Proof",
        body: "Dedicated /wallet/[address] and /token/[mint] views combine snapshot observations with live closed-swap round-trip breakdowns.",
        code: "/wallet/[address] · /token/[mint]",
        tone: "neutral",
      },
      {
        kicker: "WEEKLY & EMBEDS",
        title: "Weekly Evidence Report & Share Cards",
        body: "Balanced /weekly coverage summary plus embeddable share and token cards without wallet custody or tx prompts.",
        code: "/weekly · /embed/house-share",
        tone: "sage",
      },
    ],
    bounds: [
      { label: "TOP NAVIGATION", value: "5 items + Docs mega menu", tone: "ember" },
      { label: "MOBILE DOCK", value: "390px zero-overflow", tone: "sage" },
      { label: "WALLET CHECKS", value: "Snapshot + Live RPC", tone: "neutral" },
      { label: "CUSTODY", value: "100% Read-Only", tone: "sage" },
    ],
    speakerNote:
      "Point out how every UI element serves auditability: sortable watchlist, interactive SVG cluster graph, 20/page paginated token matrix, and mobile-first responsive dock.",
  },
  {
    id: "api-sdk-mcp",
    number: "07",
    navLabel: "API · SDK · MCP",
    layout: "api-terminal",
    kicker: "DEVELOPER & AGENT INTERFACES",
    title: "openapi 3.0.3, swagger ui, typescript sdk & mcp server.",
    subtitle:
      "Every machine interface serves the exact same validated snapshot contracts and explicit limitations.",
    steps: [
      {
        kicker: "INTERFACE 01 · OPENAPI & SWAGGER",
        title: "/api/docs & /api/docs/json",
        body: "Interactive Swagger UI with Try it out enabled across all 20 verified endpoints plus machine-readable OpenAPI 3.0.3 JSON.",
        code: "GET /api/docs · GET /api/docs/json",
      },
      {
        kicker: "INTERFACE 02 · TYPESCRIPT SDK",
        title: "@sieralabsthehouse/sdk",
        body: "Zero-config typed client defaulting to https://the-house.sieralabs.com with watchlist(), tokens(), weekly(), and wallet() helpers.",
        code: "npm install @sieralabsthehouse/sdk",
      },
      {
        kicker: "INTERFACE 03 · MCP SERVER",
        title: "@sieralabsthehouse/mcp",
        body: "Stdio JSON-RPC agent server implementing MCP 2025-06-18 & 2024-11-05 tools without hallucinating missing metrics.",
        code: "npx @sieralabsthehouse/mcp",
      },
    ],
    curlCommand: `curl -s "https://the-house.sieralabs.com/api/watchlist?limit=2"`,
    sampleJson: JSON.stringify(
      {
        generatedAt: s.generatedAt,
        source: s.source,
        analysisWindow: s.analysisWindow,
        qualification: {
          minimumPositiveTokens: 3,
          positiveAggregatePnlRequired: true,
          statisticalOutliersExcluded: true,
        },
        totalQualified: s.qualifiedCount,
        excludedOutliers: s.excludedOutliers,
        wallets: s.topWallet
          ? [
              {
                rank: s.topWallet.rank,
                positiveTokenCount: s.topWallet.positiveTokenCount,
                realizedPnlUsd:
                  s.topWallet.realizedPnlUsd !== null
                    ? Number(s.topWallet.realizedPnlUsd.toFixed(2))
                    : null,
                winRatePercent: null,
              },
            ]
          : [],
      },
      null,
      2,
    ),
    speakerNote:
      "Highlight the developer stack: Swagger UI (/api/docs), GitBook handbook (/docs), /sdk-mcp playground, @sieralabsthehouse/sdk on npm, and @sieralabsthehouse/mcp.",
  },
  {
    id: "pricing-billing",
    number: "08",
    navLabel: "USDC Billing",
    layout: "pricing-settlement",
    kicker: "MONETIZATION & SELF-SERVE KEYS",
    title: "metered api tiers settled natively in mainnet spl usdc.",
    subtitle:
      "Real SQLite keystore, Sign-In With Solana sessions, per-minute + monthly quota headers, and on-chain USDC treasury verification.",
    tiers: [
      {
        name: API_TIERS.explorer.name,
        price: "Free",
        rpm: `${API_TIERS.explorer.rpmLimit} RPM`,
        quota: `${API_TIERS.explorer.monthlyQuota.toLocaleString("en-US")} req / mo`,
        note: "Default key-protected tier for exploration",
      },
      {
        name: API_TIERS.pro_trial.name,
        price: "Free · 14d",
        rpm: `${API_TIERS.pro_trial.rpmLimit} RPM`,
        quota: `${API_TIERS.pro_trial.monthlyQuota.toLocaleString("en-US")} req / mo`,
        note: "One-time self-serve trial per wallet",
      },
      {
        name: API_TIERS.pro.name,
        price: `${API_TIERS.pro.priceUsdc} USDC`,
        rpm: `${API_TIERS.pro.rpmLimit} RPM`,
        quota: `${API_TIERS.pro.monthlyQuota.toLocaleString("en-US")} req / mo`,
        note: "30-day API pass settled on Mainnet",
        featured: true,
      },
      {
        name: API_TIERS.institutional.name,
        price: `${API_TIERS.institutional.priceUsdc} USDC`,
        rpm: `${API_TIERS.institutional.rpmLimit.toLocaleString("en-US")} RPM`,
        quota: `${API_TIERS.institutional.monthlyQuota.toLocaleString("en-US")} req / mo`,
        note: "30-day high-throughput cohort API pass",
      },
    ],
    settlementSteps: [
      "1. Wallet signs read-only SIWS nonce (/api/billing/auth/challenge -> /verify, HttpOnly cookie).",
      "2. Client requests 30m USDC payment intent (POST /api/billing/intent -> memo + treasury ATA).",
      "3. User settles exact SPL USDC on Solana Mainnet (fresh blockhash via /api/billing/blockhash).",
      "4. POST /api/billing/confirm verifies on-chain transfer and activates th_live_* API keys.",
    ],
    speakerNote:
      "Demonstrate real monetization, not fake pricing cards: SIWS login, 14-day Pro trial, and Mainnet SPL USDC pass confirmation issuing metered th_live_* keys.",
  },
  {
    id: "moat-proof",
    number: "09",
    navLabel: "Moat & Proof",
    layout: "moat-proof",
    kicker: "DIFFERENTIATION & VERIFIED SHIP",
    title: "methodology honesty backed by live tests and coderabbit audit.",
    subtitle:
      "Built as verifiable analytics infrastructure rather than a survivorship hype dashboard.",
    rows: [
      {
        capability: "Multi-Token Recurrence",
        trackers: "Single-token top PnL rank",
        explorers: "Raw balance & tx lists only",
        theHouse: "N ≥ 3 positive mint cohort + N=2/3/5 sensitivity",
      },
      {
        capability: "Bot & Outlier Discipline",
        trackers: "Surfaces MEV/>$1M spikes as alpha",
        explorers: "No cohort statistical filtering",
        theHouse: "Automated v2 exclusions + outlier holdback",
      },
      {
        capability: "Win-Rate Integrity",
        trackers: "Implies 100% win rate from wins only",
        explorers: "Manual tx reconstruction needed",
        theHouse: "winRatePercent=null offline; closed-swap RPC on click",
      },
      {
        capability: "Agent & API Delivery",
        trackers: "Closed web UI or expensive seats",
        explorers: "Rate-limited RPC endpoints",
        theHouse: "OpenAPI 3.0.3, Swagger UI, SDK, MCP & USDC billing",
      },
    ],
    proofMetrics: [
      { label: "OPENAPI PATHS", value: "20 routes (100% tested)", tone: "sage" },
      { label: "TEST SUITE", value: "120+ tests green", tone: "sage" },
      { label: "OUTLIERS HELD", value: `${fmt(s.excludedOutliers)} Q3+3×IQR filtered`, tone: "ember" },
      { label: "CODE AUDIT", value: "CodeRabbit CLI verified", tone: "neutral" },
    ],
    speakerNote:
      "Summarize our competitive moat: cross-token recurrence, outlier discipline, honest win-rate methodology, and full API/SDK/MCP + USDC billing.",
  },
  {
    id: "roadmap-cta",
    number: "10",
    navLabel: "Roadmap & CTA",
    layout: "roadmap-cta",
    kicker: "SHIPPED TODAY & NEXT MILESTONES",
    title: "inspect wallets live today — read-only, documented & metered.",
    subtitle:
      "Explore the production dashboard, technical handbook, interactive Swagger endpoints, and npm SDK/MCP packages.",
    shipped: [
      {
        kicker: "LIVE IN PRODUCTION",
        title: "v2 Snapshot + 3-Panel Workspace + Helius RPC",
        body: `Screens ${fmt(s.walletsScreened)} wallets across ${fmt(s.validatedTokenCount)} Solana ${tokenUnit} with interactive overlap network, 20/page concentration matrix, and on-click RPC round-trip checks.`,
        tone: "sage",
      },
      {
        kicker: "DEVELOPER & BILLING STACK",
        title: "/docs, /api/docs Swagger, SDK, MCP & USDC Passes",
        body: "GitBook handbook, OpenAPI 3.0.3 spec, @sieralabsthehouse/sdk, @sieralabsthehouse/mcp, and Mainnet SPL USDC API key billing.",
        tone: "ember",
      },
    ],
    nextUp: [
      {
        kicker: "NEXT MILESTONE 01",
        title: "Multi-Week Historical Retention Snapshots",
        body: "Persist weekly archived snapshots so /weekly can measure genuine week-over-week repeat-winner persistence across epochs.",
        tone: "neutral",
      },
      {
        kicker: "NEXT MILESTONE 02",
        title: "Signed Snapshot Attestations & Webhook Alerts",
        body: "Deterministic Ed25519 snapshot manifests plus cohort-overlap webhook triggers for Pro & Institutional API keys.",
        tone: "neutral",
      },
    ],
    actions: [
      { label: "Launch The House Workspace →", href: "/", primary: true },
      { label: "Open Technical Docs (/docs)", href: "/docs" },
      { label: "Try Swagger UI (/api/docs)", href: "/api/docs" },
      { label: "GitHub Repository ↗", href: PITCH_DECK_META.repoUrl, external: true },
    ],
    speakerNote:
      "Close clearly: The House is live today at the-house.sieralabs.com with verifiable snapshot screening, on-click Solana RPC checks, full OpenAPI/Swagger docs, SDK/MCP, and Mainnet USDC billing.",
  },
  ];
}

export const PITCH_SLIDES: readonly PitchSlide[] = buildPitchSlides();
