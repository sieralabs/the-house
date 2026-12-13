# The House

[![CI](https://img.shields.io/badge/CI-offline%20fixture%20only-2f6f5e)](#testing-and-ci)
[![Next.js](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org/)
[![Solana](https://img.shields.io/badge/Solana-read--only-9945ff)](https://solana.com/)

> **The House finds repeat winners across Solana tokens and checks whether a wallet's recorded losses overlap with their realized gains.**

![The House dashboard](docs/assets/the-house-dashboard.png)

![The House banner](docs/assets/the-house-banner.svg)

## What it does

The House presents a read-only snapshot of wallets, token context, and wallet evidence for a stated analysis window. It ranks the wallets present in the snapshot, shows the evidence rows behind the pattern, and lets a visitor check a canonical Solana address against that same snapshot.

The app does not sign transactions, request private keys, infer missing PnL, or provide a buy or copy-trading signal. A result is only as complete as the snapshot that produced it.

**Demo video:** The repository includes the runnable demo flow below. A hosted video URL is intentionally omitted until an approved recording exists.

## Local setup

Requirements: Node.js >=22.12.0 and npm. The snapshot runner uses native `--experimental-strip-types` support, and the current Vitest/Rolldown toolchain requires Node 22.12 or newer.

```bash
git clone <repository-url>
cd the-house
npm ci
cp .env.example .env
npm run dev
```

Open <http://localhost:3000>. The app uses the checked-in fixture when `SNAPSHOT_PATH` is unset or when the configured snapshot is missing or invalid. The fixture address shown by the UI is `11111111111111111111111111111111`.

`.env.example` contains names and safe defaults only. Copy it to `.env` for local configuration, keep real credentials out of Git, and never expose `COINGECKO_API_KEY` through a `NEXT_PUBLIC_*` variable. Fixture-only development does not need a CoinGecko key.

For a local Docker run:

```bash
cp .env.example .env
mkdir -p var/lib/the-house/snapshots
docker compose up --build
curl --fail http://127.0.0.1:3000/api/health
```

The app reads `SNAPSHOT_PATH`, which defaults to `/var/lib/the-house/snapshots/latest.json`. Runtime snapshots are not committed.

## Architecture

```text
Browser
  ├─ Next.js dashboard and wallet-check form
  └─ POST /api/wallet/check
          │
          ▼
  Snapshot loader
  ├─ valid JSON at SNAPSHOT_PATH → parsed snapshot
  └─ missing or invalid file      → checked-in fixture
          │
          ├─ GET /api/health
          └─ read-only UI metrics, wallet evidence, and verdict

Operator-run snapshot job (outside PR CI)
  └─ optional CoinGecko request → validated latest.json
```

The main routes are:

- `/` renders the dashboard from the loaded snapshot.
- `/weekly` renders the latest evidence report and coverage gaps without inventing week-over-week history.
- `/wallet/[address]` renders a shareable read-only wallet card.
- `GET /api/health` reports snapshot availability, source, and generation time.
- `POST /api/wallet/check` accepts `{ "address": "..." }`, validates the address, and returns `qualified-exit-liquidity`, `not-qualified`, or `insufficient-data`.

The contract parser rejects malformed snapshot fields instead of coercing them. The loader falls back to the fixture when a runtime snapshot cannot be parsed.

## Public read API, SDK, and MCP

The public API is read-only and serves the already loaded snapshot; it does not call CoinGecko or another provider at request time. Every response carries `generatedAt`, `source`, `analysisWindow`, and `coverage`.

- `GET /api/watchlist` returns the qualified repeat-winner rows shown on the homepage.
- `GET /api/tokens` supports `search`, `page`, and `pageSize` and reports token evidence coverage counts.
- `GET /api/weekly` returns the weekly evidence report data and summarized coverage gaps.
- `GET /api/wallet/<address>` returns wallet ranking state, verdict, and validated per-token evidence rows.

`winRatePercent` is always `null` in public API responses because the current snapshot does not support a complete per-wallet outcome denominator. Token evidence is partial and must be rendered honestly; in the 13 December 2026 schema-version-2 snapshot, House-sold coverage is `0/300`, so clients must not infer or fabricate that metric.

The typed TypeScript client lives in [`sdk/`](sdk/) as `@sieralabsthehouse/sdk`. It defaults to `https://the-house.sieralabs.com` and exposes `watchlist()`, `tokens()`, `weekly()`, and `wallet(address)` methods. Build it with `npm run sdk:build`; see [`sdk/README.md`](sdk/README.md) for the live example.

The stdio MCP server lives in [`mcp/`](mcp/) as `@sieralabsthehouse/mcp`. It answers `initialize` and `tools/list` and exposes read-only `watchlist`, `tokens`, `weekly`, and `wallet` tools. Build it with `npm run mcp:build`; see [`mcp/README.md`](mcp/README.md) for client configuration. The published package metadata contains no `workspace:*` dependency. The `/sdk-mcp` page in the app summarizes the same public interfaces and their evidence limits.

## CoinGecko API usage

CoinGecko Onchain is the live ingestion source for an operator-run snapshot refresh. The server client allowlists these HTTPS endpoints:

- `/api/v3/onchain/pools/megafilter` and network pool lists for a bounded Solana token universe.
- `/api/v3/onchain/networks/{network}/tokens/{token}/top_traders` for repeat-winner evidence.
- `/api/v3/onchain/wallets/{address}/pnl` and `/api/v3/onchain/networks/{network}/wallets/{address}/trades` for the read-only wallet flow.
- Token holder charts, top holders, and OHLCV endpoints for token evidence panels.

The client sends `COINGECKO_API_KEY` in the server-side `x-cg-pro-api-key` header. It enforces an HTTPS base URL, an allowlisted path, a request timeout, bounded concurrency, page limits, and a hard call budget. Request failures are redacted before they reach callers.

PR CI and local fixture tests never call CoinGecko. Live refresh belongs outside CI in the separately configured snapshot job. With `COINGECKO_API_KEY` set and no offline input override, the default runner builds the bounded Solana universe, fetches top traders, reports coverage gaps, and writes validated JSON to its configured output path. Offline input variables remain available for tests and controlled replays. The wrapper preserves the previous snapshot when publication fails.

Live refresh also enables bounded wallet PnL/trades enrichment for up to 25 observed wallets and token OHLCV/holder enrichment across the validated token universe, bounded by the snapshot call budget. Set `ENRICH_WALLETS=0` or `ENRICH_TOKENS=0` for a controlled replay; unavailable provider endpoints remain coverage gaps and are never replaced with fabricated values.

## Solana usage

The app uses Solana addresses as identifiers. It validates canonical base58 public keys as 32-byte values before a wallet check. It does not connect to Solana RPC, read chain state, submit transactions, request signatures, or handle private keys.

## Testing and CI

Install dependencies and run the same checks used by CI:

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run e2e-smoke
```

`npm test` runs Vitest unit and contract tests plus Node smoke tests. The suite reads only checked-in fixtures and temporary local files. It covers snapshot parsing, deterministic ranking and metric invariants, malformed-data rejection, unknown-wallet no-result behavior, route validation, secret non-exposure, and atomic snapshot publication.

`npm run e2e-smoke` builds the production app, starts a separate local production server, checks the homepage, weekly report, methodology, health endpoint, and invalid wallet input, then terminates the server process.

CI runs dependency installation, lint, typecheck, tests, and build without API secrets. It must never be changed to call CoinGecko, Solana RPC, or another live service. If a test needs external data, add a reviewed fixture or cached snapshot instead of adding a network call.

The same checks run on every pull request before a release is merged.

## Demo walkthrough

1. Run `npm ci` and `npm run dev`.
2. Open `/` and confirm the badge says `Fixture demo` or `Not live`.
3. Review the analysis window, wallet count, token count, and evidence-row count.
4. Paste the complete fixture wallet address `11111111111111111111111111111111` into the wallet-check panel and select **Check wallet**.
5. Confirm that the result shows the fixture source and the declared analysis window.
6. Try an unknown valid address to see `insufficient-data`; no fabricated verdict is produced.
7. Use `curl --fail http://localhost:3000/api/health` for a local development health check.

The dashboard also links to the weekly report, methodology, business model, token evidence, and read-only Phantom/Solflare connection flow.

## Limitations

- The fixture is demonstration data, not live analytics.
- A runtime snapshot covers only its declared wallets, tokens, method, and analysis window.
- CoinGecko market context does not prove wallet profit or wallet ownership.
- Realized PnL depends on the upstream snapshot and its declared method.
- Missing evidence returns an empty or insufficient state instead of an inferred score.
- The wallet check is read-only and does not establish causality between a user's exit and another wallet's gain.
- This product is research evidence, not financial advice, a buy signal, or a copy-trading service.

## VPS deployment

Live demo: [the-house.sieralabs.com](https://the-house.sieralabs.com/). The public reverse proxy forwards to the application on port 3011; ports 3000 and 3010 belong to other services and are left untouched.

1. Install Node.js >=22.12.0, create separate `the-house-web` and `the-house-refresh` service users plus a `the-house-data` group, and make both users members of that group. Create `/var/lib/the-house/snapshots` owned by `the-house-refresh:the-house-data` with mode `0750`, giving the web service group read/search access. Keep `/etc/the-house` owned by `root:root` (mode `0755`), and keep both environment files owned by `root:root` (mode `0600`); systemd reads them before switching to the distinct `User=` identities.
2. Copy the release to a new immutable directory such as `/opt/the-house/releases/<commit>`. Run `npm ci --omit=dev` only after the release has passed CI. Keep `/opt/the-house/current` as a symlink to the active release.
3. Copy `.env.example` to `/etc/the-house/the-house.env` for the snapshot writer, retaining `COINGECKO_API_KEY` only there, then run `sudo chown root:root /etc/the-house/the-house.env && sudo chmod 0600 /etc/the-house/the-house.env`. Copy `deploy/the-house-web.env.example` to `/etc/the-house/the-house-web.env`, set a long random `WALLET_SIGNIN_SECRET`, and never copy `COINGECKO_API_KEY` into the web environment. Keep both files `root:root` mode `0600`. For the systemd units, keep `SNAPSHOT_DIR=/var/lib/the-house/snapshots`, `SNAPSHOT_LOCK_PATH=/run/lock/the-house-snapshot.lock`, and the published filename `latest.json`. If a non-default snapshot directory is required, set the same `SNAPSHOT_DIR` in the writer environment and add a systemd drop-in granting the snapshot unit write access and the web unit read access to that exact directory; if a non-default filename is required, put only the matching `SNAPSHOT_PATH` in the web file. Never give the web service writer credentials. Do not put secrets in Git, Docker image layers, or CI logs.
4. Install `deploy/the-house.service` into `/etc/systemd/system/`, then run `sudo systemctl daemon-reload`, `sudo systemctl enable --now the-house.service`, and `curl --fail http://127.0.0.1:3011/api/health`.
5. Put a reverse proxy and TLS termination in front of port 3011. Expose only the proxy port to the public network.

## Repository notes

`src/data/snapshot.ts` is the checked-in fallback used by the application. `src/fixtures/pipeline.json` is a small parser/pipeline fixture used by tests. `scripts/snapshot-job.sh` and the files under `deploy/` describe the operator-managed refresh path; they are intentionally separate from PR CI.

## Snapshot job

Snapshot refresh is intentionally separate from PR CI. `scripts/snapshot-job.sh` is the validated daily snapshot wrapper; start it through systemd with `sudo systemctl start the-house-snapshot.service` so `/etc/the-house/the-house.env` is loaded. The unit executes `/opt/the-house/current/scripts/snapshot-job.sh` directly so each release carries the matching validator and rollback behavior; do not copy the wrapper to a separate stale system path. By default the wrapper runs `node --no-warnings --experimental-strip-types /opt/the-house/current/scripts/run-snapshot.mts` (or the `SNAPSHOT_APP_DIR` release path); `SNAPSHOT_JOB_COMMAND` is available for controlled operations and tests. A failed command keeps the previous snapshot and exits non-zero. The command must write JSON to `SNAPSHOT_OUTPUT_PATH` and must not fabricate data.

For a daily systemd run:

```bash
sudo install -m 0644 deploy/the-house-snapshot.service /etc/systemd/system/
sudo install -m 0644 deploy/the-house-snapshot.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now the-house-snapshot.timer
systemctl list-timers the-house-snapshot.timer
```

The job uses `flock` to prevent overlap. It validates JSON, writes to a temporary file, and atomically renames it to `latest.json`. A failed command leaves the previous snapshot in place. Schema-version-2-capable web releases can read legacy schema-version-1 artifacts, but unchecked legacy live wallet evidence is withheld until the first version-2 refresh; token market context remains available. New refreshes publish schema version 2. Before the first schema-version-2 publication, the wrapper preserves an existing schema-version-1 artifact as `latest.json.schema1`; that file is never overwritten by later refreshes. Keep the previous snapshot until the new file has passed application health checks; delete it only after a successful deployment window.

The production monitor is separate from the writer. Install `deploy/the-house-monitor.service` and `deploy/the-house-monitor.timer` to check `/api/health`, snapshot freshness, non-empty token/wallet evidence, and declared coverage gaps every 15 minutes. Partial coverage produces a warning in the systemd journal; stale, empty, malformed, or unavailable snapshots produce a non-zero result. The monitor never reads or sends the CoinGecko key.

## Rollback

For an application rollback, point `/opt/the-house/current` to the previous release and run `sudo systemctl restart the-house.service`. Roll back the refresh wrapper and timer with the same release; the snapshot unit intentionally follows `/opt/the-house/current`, so do not mix a `SNAPSHOT_APP_DIR` override or custom `SNAPSHOT_JOB_COMMAND` from a different release. When rolling back across the schema-version-2 boundary, first stop the snapshot timer and service, restore the preserved `latest.json.schema1` to `latest.json` with an atomic `mv`, then start the older web release; pre-version-2 readers cannot read version-2 artifacts. Verify a route supported by that release, then inspect `sudo journalctl -u the-house.service -n 100`; do not require `/api/health` when rolling back to a release that predates that route.

For a snapshot rollback under a schema-version-2-capable web release, stop both the timer and `the-house-snapshot.service`, wait for the service to stop, restore `latest.json.previous` to `latest.json` with an atomic `mv`, verify `/api/health`, then start the timer again. Version-2-capable readers accept both version-1 and version-2 artifacts. Never edit `latest.json` in place while the service is running. The production monitor must report the same live source and generation time as the restored file before the rollback is considered complete.

## CI and secrets policy

`.github/workflows/ci.yml` is limited to dependency installation, lint, typecheck, unit tests, and build. It has no secret context and must not be changed to call live APIs. Live snapshot refresh, if enabled later, must remain an operator-controlled workflow or VPS timer outside PR CI.

Do not commit `.env`, credentials, runtime snapshots, or owner-restricted media. Replace the screenshot, banner, and demo-video placeholders only with approved assets.
