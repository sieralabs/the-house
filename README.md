https://github.com/user-attachments/assets/3e77a450-54d9-4ccf-a071-1b0f6ea58151
<p align="center">Also on YouTube: <a href="https://youtu.be/2kRyeg9gf_k">https://youtu.be/2kRyeg9gf_k</a></p>

<div align="center">

<h1>The House</h1>

<p><strong>Read-only Solana repeat-winner and exit-liquidity forensics — separating persistent multi-token winners from single-token luck, automation bots, and statistical outliers.</strong></p>

<p>
  <a href="https://the-house.sieralabs.com"><img src="https://img.shields.io/badge/Live_App-the--house.sieralabs.com-ff9640?style=for-the-badge" alt="Live App" /></a>
  <a href="https://the-house.sieralabs.com/dashboard"><img src="https://img.shields.io/badge/Console-SIWS_%2B_USDC_Billing-9945FF?style=for-the-badge" alt="API Dashboard" /></a>
  <a href="https://the-house.sieralabs.com/api/docs"><img src="https://img.shields.io/badge/OpenAPI-Swagger_3.0.3-8fbf8f?style=for-the-badge" alt="Swagger UI" /></a>
  <a href="https://the-house.sieralabs.com/pitch"><img src="https://img.shields.io/badge/Deck-10--Slide_Pitch-ff9640?style=for-the-badge" alt="Pitch Deck" /></a>
</p>

<p>
  <a href="https://www.coingecko.com/en/api"><img src="https://img.shields.io/badge/Data-CoinGecko_Onchain_API-8DC63F?style=flat-square&logo=coingecko&logoColor=white" alt="CoinGecko API" /></a>
  <a href="https://solana.com"><img src="https://img.shields.io/badge/Solana-Mainnet_USDC_%2B_Helius_RPC-9945FF?style=flat-square&logo=solana&logoColor=white" alt="Solana" /></a>
  <a href="https://superteam.fun"><img src="https://img.shields.io/badge/Track-Superteam_x_CoinGecko_Analytics-ff9640?style=flat-square" alt="Superteam x CoinGecko Analytics Track" /></a>
  <a href="#testing-and-ci"><img src="https://img.shields.io/badge/Tests-129_Vitest_%2B_2_Node_Passing-10b981?style=flat-square" alt="Tests Passing" /></a>
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-16_+_TypeScript-3178c6?style=flat-square&logo=next.js&logoColor=white" alt="Next.js 16" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow?style=flat-square" alt="License: MIT" /></a>
</p>

<p>
  <a href="https://the-house.sieralabs.com">Live App</a> ·
  <a href="#why-the-house">Why The House</a> ·
  <a href="#snapshot-benchmarks">Snapshot Benchmarks</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#how-coingecko-api-is-used">CoinGecko Pipeline</a> ·
  <a href="#how-solana-is-used">Solana &amp; Helius RPC</a> ·
  <a href="#business-model--api-tiers">API &amp; Pricing</a> ·
  <a href="#typescript-sdk--mcp-server">SDK &amp; MCP</a> ·
  <a href="#setup-from-zero">Local Setup</a>
</p>

</div>

---

> *"Paste any canonical Solana wallet before you become exit liquidity. The House screens bounded 30-day CoinGecko pool cohorts (`N >= 3` positive tokens), excludes automation bots and `Q3 + 3×IQR` statistical outliers, and audits closed swap round-trips directly on Helius RPC only when clicked."*

Built by **SIERA Labs** for the **Superteam × CoinGecko Analytics Track**, **The House** turns bounded CoinGecko Onchain pool and top-trader snapshots into an auditable research terminal — complete with entity-overlap graphs, per-token concentration breakdowns, on-click Helius closed-swap win-rate audits, interactive OpenAPI / Swagger specs, workspace SDK & MCP server packages, Ed25519 SIWS authentication, and Mainnet SPL USDC API billing.

| Research Capability | Standard DEX Trackers | Copy-Trade / Signal Bots | The House (SIERA Labs) |
| :--- | :--- | :--- | :--- |
| **Multi-Token Persistence** | Ranks single-token leaderboard hits | Cherry-picks isolated high-ROI screenshots | Requires **`N >= 3` distinct positive mints** plus positive aggregate PnL across covered pools |
| **Bot & Outlier Hygiene** | Mixes MEV, routers, and survivorship spikes | Inflates average returns with extreme outliers | Filters tagged infrastructure/automation rows and withholds **`> Q3 + 3×IQR`** statistical outliers (`30` wallets) |
| **Win-Rate Integrity** | Claims unverified win percentages from profit-only feeds | Fabricates missing denominator outcomes | Keeps snapshot `winRatePercent: null`; audits closed swap round-trips **on click via Helius RPC** |
| **Gap & Boundary Disclosure** | Silently drops failed endpoints | Hides missing token history | Declares exact partial coverage (`235/300` OHLCV, `0/300` House-sold kept `null`) on snapshot read endpoints (`GET /api/watchlist`, `/api/tokens`, `/api/weekly`, `/api/wallet/:address`) |
| **Programmatic Access** | Unversioned web scraping | Closed paywalls or Telegram-only alerts | OpenAPI 3.0.3 (`/api/docs`), `/dashboard` SIWS + USDC API keys, typed SDK, and stdio MCP server |

---

## Snapshot Benchmarks

Figures below record the point-in-time schema-version-2 CoinGecko snapshot captured on **December 14, 2026** (`generatedAt: 2026-12-14T03:28:13.798Z`, `30 days` analysis window); query [`/api/weekly`](https://the-house.sieralabs.com/api/weekly) and [`/api/watchlist`](https://the-house.sieralabs.com/api/watchlist) for the latest refresh served by [`the-house.sieralabs.com`](https://the-house.sieralabs.com):

| Metric | Captured Value (Dec 14, 2026) | Scope & Source |
| :--- | :--- | :--- |
| **Wallets Screened** | `9,593` wallet records across `300` pools | `360` Solana pool candidates across `18` CoinGecko pages (`candidateCount: 360`, `validatedTokenCount: 300`; `/api/weekly`) |
| **Qualified Repeat Winners (`N >= 3`)** | `657` wallets | `>= 3` distinct positive-PnL tokens with positive aggregate PnL (`/api/watchlist`, `totalQualified: 657`) |
| **Statistical Outliers Withheld** | `30` wallets (`> Q3 + 3×IQR`) | Excluded from rankings and public verdicts pending independent verification (`/api/watchlist`, `excludedOutliers: 30`) |
| **Strongest Qualified Wallet (PnL)** | [`Djpy...mbCk`](https://the-house.sieralabs.com/wallet/DjpyhY3sYqA1t9kN64LZ1dgkDABVmVjPa55YxALgmbCk) — `5` positive tokens, `$16,123` realized PnL | Qualified repeat winner in the Dec 14 snapshot; snapshot `winRatePercent` stays `null`, win rate is verified on demand via live RPC (demo shows `23.1%` for the recurrence leader) |
| **Token Context Coverage** | `235/300` OHLCV paths · `235/300` top-holder snapshots | Missing coverage declared explicitly (`65` OHLCV gaps, `65` top-holder gaps, `27` token entries with automated/infrastructure rows excluded; `House-sold` `0/300` kept `null`) |

> **Fixture-First Safety:** Local clones, tests, and PR CI never require live CoinGecko or Helius credentials — when `SNAPSHOT_PATH` is unset, the server checks `/var/lib/the-house/snapshots/latest.json` and automatically falls back to the checked-in fixture [`src/data/snapshot.ts`](src/data/snapshot.ts) (`11111111111111111111111111111111`) whenever that file is absent or invalid (set `SNAPSHOT_PATH=/nonexistent` to force fixture mode if a runtime file already exists at the default path).

---

## Live Surfaces

| Surface | Route / URL | Purpose |
| :--- | :--- | :--- |
| **Investigation Workspace** | [`the-house.sieralabs.com`](https://the-house.sieralabs.com) | Hero Three.js cluster visual, Verified Proof #01 card, 3-panel Repeat-Winner Watchlist + Overlap Graph + Concentration Donut, Token Directory, API Playground & Pricing |
| **Wallet Forensic Verdict** | [`/wallet/[address]`](https://the-house.sieralabs.com/wallet/projjosVCPQH49d5em7VYS7fJZzaqKixqKtus7yk416) | Rank decomposition (`Recurrence #` vs `Raw PnL #`), per-token realized PnL ledger, and **on-click Live Solana RPC swap audit** |
| **Token Evidence View** | [`/token/[mint]`](https://the-house.sieralabs.com/token/12rs7VjWEov78pu3fJGiV9wc6Ahev7RTUu8VwwzU5Ej4) | Provider USD price, 24h change (outlier-capped), top-holder share, holder snapshots & OHLCV path |
| **Weekly Report** | [`/weekly`](https://the-house.sieralabs.com/weekly) | Current window metrics, computed `Q3 + 3×IQR` cutoff, top-10 repeat winners, and explicit coverage gaps |
| **Methodology & Bounds** | [`/methodology`](https://the-house.sieralabs.com/methodology) | Qualification thresholds (`N = 2, 3, 5`), statistical outlier filtering, and strict honesty boundaries |
| **Handbook & OpenAPI Specs** | [`/docs`](https://the-house.sieralabs.com/docs) · [`/api/docs`](https://the-house.sieralabs.com/api/docs) · [`/api/docs/json`](https://the-house.sieralabs.com/api/docs/json) | Searchable handbook, interactive Swagger UI (*Try it out* enabled), and OpenAPI 3.0.3 JSON document |
| **SDK & MCP Reference** | [`/sdk-mcp`](https://the-house.sieralabs.com/sdk-mcp) | Workspace TypeScript SDK (`@sieralabsthehouse/sdk`), stdio MCP server (`@sieralabsthehouse/mcp`), and live Playground |
| **API Key & USDC Console** | [`/dashboard`](https://the-house.sieralabs.com/dashboard) · [`/pricing`](https://the-house.sieralabs.com/pricing) | Passwordless Ed25519 SIWS login (Solflare / Phantom), self-serve API key workspace, 14-day Pro Trial, and Mainnet SPL USDC checkout |
| **Interactive Pitch Deck** | [`/pitch`](https://the-house.sieralabs.com/pitch) | Fixed 16:9 10-slide architecture & hackathon presentation deck |
| **Service Health Probe** | [`/api/health`](https://the-house.sieralabs.com/api/health) | Snapshot availability, `generatedAt`, and active `source` telemetry |

---

## Why The House

- **Multi-Token Persistence Instead of Lucky Singletons:** Standard leaderboards spotlight one-hit wallets boosted by survivorship spikes or MEV bots. The House screens bounded `30`-day cohorts (`9,593` wallet records across `300` Solana pools) and qualifies only wallets with **`N >= 3` positive-PnL tokens** and positive aggregate PnL (`657` qualified wallets), while withholding `30` statistical outliers (`> Q3 + 3×IQR`).
- **On-Demand Chain Verification Over Fabricated Win Rates:** CoinGecko top-trader tables report positive-pool realized profit without counterparty loss trades. The House keeps snapshot `winRatePercent: null` by default and verifies closed swap round-trips **live via Helius RPC only when clicked** on `/wallet/[address]`.
- **Full Coverage & Gap Transparency:** Every snapshot response (`GET /api/watchlist`, `/api/tokens`, `/api/weekly`, `/api/wallet/:address`) explicitly surfaces exact partial coverage (`235/300` OHLCV paths, `235/300` top-holder snapshots, `House-sold` `0/300` kept `null`), alongside OpenAPI 3.0.3 Swagger docs (`/api/docs`), a typed SDK, and a stdio MCP server.

---

## Screenshots

<table>
  <tr>
    <td width="50%">
      <a href="docs/screenshots/01-hero-proof.png"><img src="docs/screenshots/01-hero-proof.png" alt="The House Hero and Verified Snapshot Proof" /></a>
      <br /><sub><strong>1. Hero &amp; Verified Snapshot Proof Card</strong> — Instant wallet lookup bar backed by real cohort proof (<code>657</code> qualified wallets of <code>9,593</code> screened, strongest qualified wallet <code>$16,123</code>) and explicit profit-row disclosure.</sub>
    </td>
    <td width="50%">
      <a href="docs/screenshots/02-workspace-network.png"><img src="docs/screenshots/02-workspace-network.png" alt="Solana 3-Panel Investigation Workspace" /></a>
      <br /><sub><strong>2. 3-Panel Investigation Workspace</strong> — Sortable Repeat-Winner Watchlist (by recurrence or PnL), interactive Entity Overlap Network, and <code>300</code>-token Concentration Matrix (20/page).</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <a href="docs/screenshots/03-wallet-verdict-rpc.png"><img src="docs/screenshots/03-wallet-verdict-rpc.png" alt="Wallet Verdict and On-Click Solana RPC Panel" /></a>
      <br /><sub><strong>3. Wallet Verdict &amp; On-Click Live RPC Audit</strong> — Full rank context, on-demand Helius round-trip audit trigger, and aligned mint-tagged token ledger.</sub>
    </td>
    <td width="50%">
      <a href="docs/screenshots/04-dashboard-console.png"><img src="docs/screenshots/04-dashboard-console.png" alt="Developer Console and Mainnet USDC Billing" /></a>
      <br /><sub><strong>4. API Keys Console &amp; Live Playground</strong> — Solflare / Phantom Ed25519 SIWS login, quota-metered <code>th_live_...</code> keys, Mainnet USDC checkout, and built-in Playground tester.</sub>
    </td>
  </tr>
</table>

---

## How CoinGecko API is Used

CoinGecko Pro Onchain API powers offline snapshot builds ([`src/lib/server/coingecko.ts`](src/lib/server/coingecko.ts), [`src/lib/server/live-snapshot.ts`](src/lib/server/live-snapshot.ts)) run by operators outside PR CI. The runtime web app serves only validated snapshots and never exposes `COINGECKO_API_KEY` to browsers or executes live CoinGecko calls on public GET requests:

| Pipeline Stage | Allowlisted CoinGecko Endpoint | Purpose & Guardrails |
| :--- | :--- | :--- |
| **1. Solana Pool Discovery** | `GET /api/v3/onchain/pools/megafilter` (fallback `GET /api/v3/onchain/networks/{network}/pools`) | Discovers a bounded Solana universe (`MAX_UNIVERSE_LIMIT = 300` validated mints, max `20` pages via `COINGECKO_MAX_PAGES`). |
| **2. Top-Trader Evidence** | `GET /api/v3/onchain/networks/{network}/tokens/{token}/top_traders` (`traders=max`, `sort=realized_pnl_usd_desc`, `include_address_label=true`) | Pulls top-trader profit rows per token and filters infrastructure/automated account labels (`20` tokens trimmed in active snapshot). |
| **3. Bounded Wallet Enrichment** | `GET /api/v3/onchain/wallets/{address}/pnl` & `GET /api/v3/onchain/networks/{network}/wallets/{address}/trades` | Optional enrichment across up to `25` observed wallets (`ENRICH_WALLETS=0` disables for offline/fast replays). |
| **4. Token Market & Holder Context** | `.../ohlcv/{timeframe}`, `.../top_holders`, `.../holders_chart` | Supplies token prices, 24h changes, candle paths (`235/300`), and top-holder share summaries (`235/300`); unavailable endpoints stay explicit gaps. |
| **5. Security & Budget Controls** | Server header `x-cg-pro-api-key` | Enforces HTTPS origin lock, path allowlist, `10s` default timeout (`<= 30s`), `MAX_CONCURRENCY = 8`, `MAX_RETRIES = 2`, and `HARD_CALL_BUDGET = 5000` (`CoinGeckoRefreshBudget`) with redacted error output. |

---

## How Solana is Used

Solana powers canonical address validation, on-click live swap win-rate verification, zero-gas wallet authentication, and Mainnet USDC API settlement:

1. **On-Click Live Swap Win-Rate Verification ([`src/lib/server/helius-wallet.ts`](src/lib/server/helius-wallet.ts)):**
   - Snapshot rows lack losing-swap denominators, so snapshot `winRatePercent` remains `null`.
   - Clicking **Check live RPC win rate →** (`POST /api/wallet/rpc`) triggers a quota-bounded Helius scan **only on demand** (`getBalance`, `getTokenAccountsByOwner` across SPL Token & Token-2022, and up to `2` pages × `100` transactions from `https://api-mainnet.helius-rpc.com/v0/addresses/{address}/transactions` with `12s` timeout).
   - `aggregateClosedSwapPositions` pairs closed token round-trips against `WSOL`, `USDC`, and `USDT`, computes `sampledWinRatePercent`, and caches responses in memory for `5 minutes` (`MAX_CACHE_ENTRIES = 200`).

2. **Ed25519 SIWS & Mainnet SPL USDC Billing ([`src/lib/server/billing/`](src/lib/server/billing/keystore.ts)):**
   - **Zero-Password Sessions:** `POST /api/billing/auth/challenge` → `verify` authenticates **Solflare** / **Phantom** wallets via Node Ed25519 signature verification ([`ed25519.ts`](src/lib/server/billing/ed25519.ts)) and sets an `HttpOnly` `house_billing_session` cookie.
   - **Mainnet-Beta SPL USDC Checkout:** Upgrades build a client-signed transfer for **Mainnet USDC (`EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`, 6 decimals)** with `CreateAssociatedTokenAccountIdempotent` + `TransferChecked` + unique Memo (`th:<intent_suffix>`) paid to treasury [`283KaftTNJVVi1SX8JzGhK61L6e5AiUGXvdzte4mafsK`](https://solscan.io/account/283KaftTNJVVi1SX8JzGhK61L6e5AiUGXvdzte4mafsK).
   - **Strict Receipt Verification ([`usdc-verify.ts`](src/lib/server/billing/usdc-verify.ts)):** Verifies transactions on Solana RPC at `confirmed` commitment, checking sender signature, exact `expectedMemo`, net treasury ATA balance delta, and single-use tx signature replay protection before upgrading active keys.

---

## Business Model & API Tiers

Interactive lookup on `/` stays free and read-only as a public research wedge; automated desks, wallets, and MCP agents provision metered `th_live_...` keys in **`/dashboard`** backed by SQLite usage accounting ([`keystore.ts`](src/lib/server/billing/keystore.ts), [`meter.ts`](src/lib/server/billing/meter.ts)):

| Tier (`ApiTierId`) | Price | Rate Limit | Monthly Quota | Activation Method |
| :--- | :--- | :--- | :--- | :--- |
| **Explorer (`explorer`)** | `0 USDC` | `30 RPM` | `10,000 / month` | Instant self-serve key via Solflare / Phantom SIWS (`max 5 active keys/wallet`) |
| **Pro 14-Day Trial (`pro_trial`)** | `0 USDC` (14 days) | `300 RPM` | `50,000 / month` | Wallet-gated instant trial activation in `/dashboard` |
| **Pro API (`pro`)** | `10 USDC` (30 days) | `300 RPM` | `100,000 / month` | Mainnet SPL USDC transfer verified on-chain (upgrades active wallet keys) |
| **Institutional (`institutional`)** | `50 USDC` (30 days) | `1,500 RPM` | `2,000,000 / month` | Mainnet SPL USDC transfer verified on-chain |

Successful API-key responses on metered endpoints (`GET /api/watchlist`, `/api/tokens`, `/api/weekly`, `/api/wallet/:address`) return `X-House-Tier`, `X-House-Key-Prefix`, `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-Monthly-Quota`, and `X-Monthly-Usage`; anonymous calls return only `X-House-Tier: public-anonymous`, and authentication or quota error responses omit these metering headers.

### Quick REST Examples

```bash
# Public health check
curl -sS "https://the-house.sieralabs.com/api/health"

# Qualified repeat-winner watchlist (optional X-API-Key header)
curl -sS -i -H "X-API-Key: th_live_YOUR_KEY" \
  "https://the-house.sieralabs.com/api/watchlist?limit=5&sort=recurrence"

# Single wallet forensic check (read-only snapshot match)
curl -sS -X POST "https://the-house.sieralabs.com/api/wallet/check" \
  -H "content-type: application/json" \
  -d '{"address":"projjosVCPQH49d5em7VYS7fJZzaqKixqKtus7yk416"}'
```

---

## TypeScript SDK & MCP Server

The repository ships two workspace packages built directly from TypeScript source (they are **not published to the public npm registry** yet, so build them locally from the repo root):

- [`sdk/`](sdk/) (`@sieralabsthehouse/sdk`) — Typed `HouseClient` and `createHouseClient` ([`sdk/README.md`](sdk/README.md)) wrapping `watchlist()`, `tokens()`, `weekly()`, and `wallet(address)` with `https://the-house.sieralabs.com` as default base URL.
- [`mcp/`](mcp/) (`@sieralabsthehouse/mcp`) — JSON-RPC stdio server (`the-house-mcp`, [`mcp/README.md`](mcp/README.md)) and hosted Streamable HTTP endpoint (`POST https://the-house.sieralabs.com/api/mcp`) supporting MCP `2025-06-18` & `2024-11-05` with 5 read-only tools: `watchlist`, `tokens`, `weekly`, `wallet`, and `wallet_rpc`.

### Build & Run from Source

```bash
npm ci
npm run sdk:build
npm run mcp:build

# Run the live SDK example against the-house.sieralabs.com
npm --prefix sdk run example
```

Remote Streamable HTTP MCP (zero-install for Claude Code / Cursor / Codex):

```bash
claude mcp add --transport http the-house https://the-house.sieralabs.com/api/mcp
```

Or stdio MCP client configuration from local source:

```json
{
  "mcpServers": {
    "the-house": {
      "command": "node",
      "args": ["/path/to/the-house/mcp/dist/index.js"],
      "env": {
        "HOUSE_BASE_URL": "https://the-house.sieralabs.com"
      }
    }
  }
}
```

---

## Architecture

```mermaid
flowchart LR
  subgraph Offline["Operator Refresh (Outside PR CI)"]
    CG["CoinGecko Pro Onchain API"] -->|"Megafilter + Top Traders + OHLCV"| Job["scripts/run-snapshot.mts"]
    Job -->|"Schema v2 Validator + flock"| File["latest.json (or src/data/snapshot.ts)"]
  end

  subgraph Web["Next.js 16 App Router (:3011)"]
    File -->|"Read-only Parse"| API["REST API + OpenAPI 3.0.3 (/api/*)"]
    API --> UI["Workspace / Wallet / Token / Docs / Pitch"]
    API -->|"Built Packages"| Clients["@sieralabsthehouse/sdk & /mcp"]
    KS["SQLite Keystore + Billing Meter"] --> API
  end

  subgraph Solana["On-Demand & Billing Solana Flows"]
    UI -->|"On-Click POST /api/wallet/rpc"| Helius["Helius JSON-RPC & Enhanced Txs"]
    UI -->|"Ed25519 SIWS + USDC Intent"| Mainnet["Solana Mainnet USDC Verification"]
    Mainnet --> KS
  end
```

```text
the-house/
├── src/
│   ├── app/
│   │   ├── page.tsx                         # Investigation workspace homepage
│   │   ├── weekly/page.tsx                  # Bounded window summary & coverage gaps
│   │   ├── methodology/page.tsx             # Qualification criteria, sensitivity & bounds
│   │   ├── docs/                            # Technical Handbook + docs.css
│   │   ├── sdk-mcp/                         # SDK & MCP interactive hub
│   │   ├── pitch/                           # 10-slide 16:9 interactive pitch deck
│   │   ├── pricing/ & dashboard/            # Tiers overview, SIWS login, API key & USDC checkout
│   │   ├── wallet/[address]/ & token/[mint]/# Wallet verdict/RPC audit & token drill-downs
│   │   └── api/                             # watchlist, tokens, weekly, wallet/*, billing/*, docs, health
│   ├── components/                          # HeroThreeCanvas, InvestigationWorkspace, BillingConsole, ApiPlayground
│   ├── data/snapshot.ts                     # Checked-in offline fallback fixture
│   └── lib/
│       ├── analytics.ts & pipeline/         # Deduplication, N>=3 ranking, overlap graph, Q3+3×IQR cutoff
│       └── server/                          # coingecko.ts, live-snapshot.ts, helius-wallet.ts, billing/*
├── sdk/                                     # @sieralabsthehouse/sdk source & live example
├── mcp/                                     # @sieralabsthehouse/mcp stdio JSON-RPC server
├── scripts/                                 # run-snapshot.mts, validate-snapshot.mts, monitor-snapshot.mjs, e2e-smoke.mjs
├── deploy/                                  # systemd unit templates (web, snapshot timer, monitor timer)
└── tests/                                   # 17 Vitest suites (129 tests) + 2 Node security smoke tests
```

---

## Setup from Zero

Requirements: **Node.js `^22.13.0 || >=23.4.0`** (or `>=22.12.0` / `23.0–23.3` with `NODE_OPTIONS="--experimental-sqlite"` for the SQLite billing keystore) and **npm** (`run-snapshot.mts` uses native `--experimental-strip-types`).

```bash
git clone https://github.com/sieralabs/the-house.git
cd the-house
npm ci
cp .env.example .env
npm run dev
```

Open <http://localhost:3000>. With `COINGECKO_API_KEY` empty and no valid snapshot file at `SNAPSHOT_PATH` (default `/var/lib/the-house/snapshots/latest.json`), the app serves the checked-in fixture (`11111111111111111111111111111111`); pass `SNAPSHOT_PATH=/nonexistent` to force fixture mode when a local snapshot already exists. See [`.env.example`](.env.example) for server-only `COINGECKO_API_KEY`, `WALLET_SIGNIN_SECRET`, and `SNAPSHOT_PATH` variables.

Local Docker smoke run:

```bash
cp .env.example .env
mkdir -p var/lib/the-house/snapshots
SNAPSHOT_DIR=./var/lib/the-house/snapshots docker compose up -d --build
until curl --fail --silent http://127.0.0.1:3000/api/health; do sleep 1; done
```

---

## Testing and CI

Run the full CI and package verification suite locally using checked-in fixtures (zero external API secrets required):

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run sdk:build
npm run mcp:build
npx playwright install --with-deps chromium
npm run e2e
npm run e2e-smoke
```

- `npm test` runs **17 Vitest files (129 tests)** plus **2 Node smoke tests** covering schema parsing, deterministic ranking, `Q3 + 3×IQR` outlier filtering, unknown-wallet non-fabrication, OpenAPI schema integrity, billing/SIWS logic, Helius closed-swap pairing, and secret isolation.
- `npx playwright install --with-deps chromium && npm run e2e` runs the full Playwright browser suite matching `.github/workflows/ci.yml`; `npm run e2e-smoke` starts a local server against the production build and verifies HTTP routes including `/`, `/weekly`, `/methodology`, `/docs`, `/sdk-mcp`, `/pitch`, `/pricing`, `/dashboard`, `/api/docs`, `/api/docs/json`, and `/api/health`.
- `.github/workflows/ci.yml` never stores or uses live API keys.

---

## Limitations & Analytical Scope

- **Bounded Window:** Results apply strictly to the analyzed snapshot window (`30 days`) and top-`300` Solana token cohort — not the entire Solana market.
- **No Inferred Win Rates or Holdback Scores:** Aggregate CoinGecko rows do not supply a losing-swap denominator (`winRatePercent` remains `null` unless the user explicitly runs on-click Helius RPC verification), and `House-sold %` remains `unavailable` (`0/300`) when absent.
- **Not Investment Advice or Causality:** Exit-liquidity overlap shows historical co-occurrence in snapshot data, never causality, copy-trade signals, or financial advice.

---

## Snapshot & VPS Deployment

Production runs at [`the-house.sieralabs.com`](https://the-house.sieralabs.com/) behind a TLS reverse proxy forwarding to port `3011`.

### VPS Provisioning & Release Setup

1. Install Node.js `^22.13.0 || >=23.4.0` (or add `NODE_OPTIONS=--experimental-sqlite` on `22.12` / `23.0–23.3`) and **Python 3** (`python3`, required by `scripts/snapshot-job.sh` on subsequent refreshes), create distinct `the-house-web` and `the-house-refresh` service users plus a shared `the-house-data` group, and make both users members of that group. Create `/var/lib/the-house/snapshots` owned by `the-house-refresh:the-house-data` (`0750`) so the web service has read/search access only, and create `/var/lib/the-house/billing` owned by `the-house-web:the-house-data` (`0700`) so only the web service identity can access billing SQLite state under `ReadWritePaths`. Keep `/etc/the-house` owned by `root:root` (`0755`).
2. Copy the CI-verified release into an immutable release directory (`/opt/the-house/releases/<commit>`), run `npm ci && npm run build`, and point `/opt/the-house/current` to the active release (`ln -sfn`).
3. Copy [`.env.example`](.env.example) to `/etc/the-house/the-house.env` for the snapshot writer and set a non-empty `COINGECKO_API_KEY` there before the first snapshot run (without it, the snapshot job fails rather than writing a fixture). Copy [`deploy/the-house-web.env.example`](deploy/the-house-web.env.example) to `/etc/the-house/the-house-web.env` with a strong `WALLET_SIGNIN_SECRET` plus `HELIUS_API_KEY` (required for `/wallet/[address]` on-click live RPC audits and Mainnet USDC tx confirmation; never copy `COINGECKO_API_KEY` into the web env). Keep both files `root:root` mode `0600`.
4. Install `deploy/the-house.service` into `/etc/systemd/system/`, run `sudo systemctl daemon-reload`, `sudo systemctl enable --now the-house.service`, then `sudo systemctl restart the-house.service` after updating `/opt/the-house/current` (so an already running process loads the new release), and verify `curl --fail http://127.0.0.1:3011/api/health` behind TLS.

### Daily Snapshot Job & Monitor

- **Snapshot Refresh (`scripts/snapshot-job.sh`):** Install `deploy/the-house-snapshot.service` and `deploy/the-house-snapshot.timer` into `/etc/systemd/system/`, run `sudo systemctl daemon-reload`, and run `sudo systemctl enable --now the-house-snapshot.timer`. Enabling the timer schedules the daily run without triggering an immediate refresh, and `/api/health` still returns HTTP `200` with `"source": "fixture"` until the first snapshot publishes — ensure `COINGECKO_API_KEY` is set in `/etc/the-house/the-house.env`, ensure `/run/lock` is writable by `the-house-refresh` (or add a systemd `RuntimeDirectory=the-house-snapshot` / matching `ReadWritePaths=` drop-in override under `ProtectSystem=strict` and set `SNAPSHOT_LOCK_PATH` inside it), run `sudo systemctl start the-house-snapshot.service`, and verify `/api/health` reports `"source": "coingecko"`. Uses `flock`, validates JSON (`validate-snapshot.mts`), and atomically renames to `latest.json` while keeping `latest.json.previous` and preserving `latest.json.schema1` before the first v2 upgrade.
- **Health Monitor (`scripts/monitor-snapshot.mjs`):** Install `deploy/the-house-monitor.service` and `deploy/the-house-monitor.timer` into `/etc/systemd/system/`, run `sudo systemctl daemon-reload`, and run `sudo systemctl enable --now the-house-monitor.timer` to check `/api/health`, snapshot freshness, and coverage status every 15 minutes without accessing CoinGecko keys.

### Rollback Procedure

- **Application Rollback:** Repoint `/opt/the-house/current` to the previous release directory and run `sudo systemctl restart the-house.service`. If rolling back to a pre-schema-v2 web release, first stop `the-house-snapshot.timer` and `the-house-snapshot.service`, wait for the service to stop, restore `latest.json.schema1` to `latest.json` via atomic `mv`, then start the older web release.
- **Snapshot Rollback (Schema-v2 Readers):** Stop both `the-house-snapshot.timer` and `the-house-snapshot.service` and wait for the service to finish stopping. Inspect `schemaVersion` in `latest.json.previous` (`node -p "JSON.parse(require('node:fs').readFileSync('/var/lib/the-house/snapshots/latest.json.previous','utf8')).schemaVersion"`): if it is `2`, atomically `mv` `latest.json.previous` back to `latest.json` (never edit `latest.json` in place while running) and verify `/api/health`, keeping `the-house-snapshot.timer` stopped until the refresh issue is resolved (re-enabling `Persistent=true` too early can trigger a catch-up refresh and overwrite the restored snapshot); if `latest.json.previous` is still schema `1` (the first v2 upgrade backup), note that schema-v2 web readers withhold legacy live wallet evidence on schema-v1 artifacts—so either retain a known-good v2 snapshot or roll the web release back to the matching pre-v2 release using `latest.json.schema1`.

See [`docs/deployment-proof.md`](docs/deployment-proof.md) and [`deploy/`](deploy/) for all systemd unit files and environment templates.
