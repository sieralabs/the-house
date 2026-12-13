# The House Runbook

## Milestones

2026-12-12 19:16 WIB — [the-house] [qa-remediation] — prepared focused judge-QA remediation PRs for wallet PnL integrity, token evidence coverage, public copy consistency, and branded routes/token directory — lint, 66 tests, and production build pass locally; final browser QA pending.
2026-12-12 19:40 WIB — [the-house] [qa-remediation] — completed production-build endpoint and browser QA for focused remediation PRs, including desktop and exact 360px/390px mobile widths — functional acceptance checks pass and mobile horizontal overflow is fixed.
2026-12-12 20:54 WIB — [the-house] [qa-remediation] — prioritized live trader and wallet evidence ahead of optional token enrichment under one bounded concurrency schedule — lint, typecheck, 69 tests, and production build pass locally.
2026-12-13 10:47 WIB — [diagnosis] — measured live schema-version-1 snapshot and schema-version-2 diagnostic refresh distribution; identified stale copied snapshot wrapper as the publication blocker — diagnosis complete before code change.
2026-12-13 10:48 WIB — [code] — changed snapshot systemd execution to the release-local validated wrapper and documented the no-stale-copy rule — lint, typecheck, and 76 tests pass.
2026-12-13 10:48 WIB — [e2e] — ran production build and local endpoints against a schema-version-2 diagnostic snapshot — homepage repeat winners non-empty, token page 200, weekly 200, wallet valid 200 with evidence rows, invalid wallet 400.
2026-12-13 10:51 WIB — [code] — grouped weekly provider coverage gaps into counted human summaries and renamed the homepage methodology pricing label to Pro watchlist — lint, typecheck, 77 tests, and production build pass.
2026-12-13 10:51 WIB — [e2e] — ran local production endpoints for weekly/copy remediation against real schema-version-2 diagnostic data — weekly has zero raw mint gap lines, Base Rate absent, wallet valid 200 with evidence rows, invalid wallet 400.
2026-12-13 11:22 WIB — [pr] — opened ready focused PRs for schema-version-2 snapshot publication and weekly/copy remediation — PRs open, not merged.
2026-12-13 11:22 WIB — [ci] — production builds, endpoint checks, and browser QA completed for the remediation heads — CI green and no horizontal overflow at desktop or mobile widths.
2026-12-13 11:22 WIB — [review] — fixed reviewer findings on rollback release alignment, wallet coverage grouping, normalized token identifiers, and invalid-token classification — zero unresolved review threads.
2026-12-13 12:38 WIB — [code] — rendered validated per-token evidence rows on wallet detail pages without repeating aggregate enrichment values — lint, typecheck, and 76 tests pass.
2026-12-13 12:38 WIB — [e2e] — opened every homepage top-five qualified wallet locally against real schema-version-2 diagnostic data — wallet pages return 200 with 5, 3, 12, 3, and 4 evidence rows.
2026-12-13 12:45 WIB — [review] — completed integrated endpoint/browser validation and reviewer passes for the remediation PRs — zero unresolved real-bug threads, 77 tests pass, production build passes.
2026-12-13 13:47 WIB — [code] — added focused public read-only snapshot API routes for watchlist, tokens, weekly, and wallet evidence — lint, typecheck, and 82 tests pass.
2026-12-13 13:47 WIB — [e2e] — ran production build and local endpoints against the live schema-version-2 snapshot — homepage and weekly return 200, four API routes return real snapshot data, invalid token pagination and wallet input return 400 with snapshot metadata, and API watchlist/token coverage numbers match the homepage.
2026-12-13 13:52 WIB — [code] — added the typed TypeScript SDK package, live example, package build step, and README public API/SDK documentation — lint, typecheck, SDK build, production build, and 87 tests pass.
2026-12-13 13:52 WIB — [e2e] — ran the SDK example against a local production server backed by the live schema-version-2 snapshot — it printed five real repeat winners, token coverage 257/300 OHLCV, 255/300 top-holder, 0/300 House-sold, and three evidence observations for the first wallet.
2026-12-13 13:57 WIB — [review] — fixed wallet-scoped enrichment PnL leaking into per-token comparison evidence — lint, typecheck, production build, and 83 tests pass; live-snapshot E2E returns insufficient-data with zero non-null comparison rows for an enriched wallet.
2026-12-13 13:59 WIB — [code] — added the stdio MCP package, four read-only tools, /sdk-mcp documentation page, and README MCP section — lint, typecheck, SDK/MCP builds, production build, and 91 tests pass.
2026-12-13 13:59 WIB — [e2e] — exercised /sdk-mcp and MCP stdio against a local production server backed by the live schema-version-2 snapshot — initialize and tools/list succeed, wallet tool returns three real evidence rows, /sdk-mcp renders win-rate and House-sold limits honestly, and npm pack has no workspace dependency.
2026-12-13 14:03 WIB — [review] — preserved malformed successful-response JSON as SDK request failures while keeping HTTP error fallback payloads — targeted SDK regression tests, typecheck, SDK build, and lint pass.
2026-12-13 14:17 WIB — [review] — wrapped the SDK default browser fetch so Chromium never invokes it with the client receiver — full test suite, typecheck, SDK build, and lint pass.
2026-12-13 14:21 WIB — [review] — fixed MCP malformed-body handling, argument/schema validation, primitive JSON-RPC input, protocol fallback, npm-bin symlink startup, and snapshot provenance labeling — 100 tests, lint, typecheck, builds, endpoint E2E, and packed npm-bin E2E pass.
2026-12-13 14:29 WIB — [review] — aligned MCP negotiation and unknown-tool dispatch with the protocol by removing unsupported batch-required versions and returning -32602 for missing tools — 101 tests, lint, typecheck, MCP build, and direct protocol E2E pass.
2026-12-13 14:29 WIB — [pr] — opened the ready public API, TypeScript SDK, and MCP/documentation pull requests as a three-layer stack — PRs open, not merged, not deployed, and not published.
2026-12-13 14:29 WIB — [ci] — local production-build endpoint E2E passed on the final integrated head for homepage, weekly, four API routes, invalid inputs, SDK example, MCP stdio, and npm-bin execution — all requested E2E evidence recorded in the PRs.
2026-12-13 14:29 WIB — [review] — completed the CodeRabbit fix loop for API data integrity, SDK response/fetch handling, and MCP protocol execution — zero unresolved review threads on the stack.
2026-12-13 15:15 WIB — [review] — fixed post-merge MCP protocol follow-ups for clean stdout launch docs, request ID validation, and invalid-parameter -32602 handling — 103 tests, lint, typecheck, MCP build, production build, and live-default stdio E2E pass.
2026-12-13 15:24 WIB — [pr] — opened ready MCP protocol follow-up PR #33 — awaiting owner merge; no deploy or npm publish.
2026-12-13 15:24 WIB — [ci] — MCP protocol follow-up PR #33 build and Devin Review green — validation remained at 103 tests, lint, typecheck, MCP build, production build, and live-default stdio E2E.
2026-12-13 15:24 WIB — [review] — MCP protocol follow-up PR #33 completed full CodeRabbit review with no actionable comments — no unresolved real-bug threads.
2026-12-14 03:53 WIB — [start] — fresh clone for visual QA UI minors (footer wrap, docs timestamp, sdk-mcp break, results align, duplicate row, wallet spacing) — started, live deploy untouched.
2026-12-14 03:56 WIB — [code] — footer POWERED BY label kept on one line and homepage token results count center-aligned with search input — code done, e2e pending.
2026-12-14 04:02 WIB — [e2e] — production build served locally against live schema-v2 snapshot — footer label one line on home and weekly, results count center delta 0px (baseline 14px), overlap rows 12 unique pairs, 123 tests pass — e2e pass.
2026-12-14 04:03 WIB — [pr] — opened ready PR #34 for footer powered-by one-line label and token results alignment, overlap duplicate investigated as distinct pairs — PR open, not merged.
2026-12-14 04:07 WIB — [ci] — PR #34 CI build pass on head 0041619 — CI green.
2026-12-14 04:07 WIB — [coderabbit-clean] — PR #34 CodeRabbit review on head 0041619 reported no actionable comments and zero unresolved threads — CodeRabbit clean.
2026-12-14 04:07 WIB — [done] — footer powered-by label and token results alignment PR #34 ready for owner merge decision, not merged or deployed — done.
