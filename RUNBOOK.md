# The House Runbook

## Milestones

2026-12-12 19:16 WIB — [the-house] [qa-remediation] — prepared focused judge-QA remediation PRs for wallet PnL integrity, token evidence coverage, public copy consistency, and branded routes/token directory — lint, 66 tests, and production build pass locally; final browser QA pending.
2026-12-12 19:40 WIB — [the-house] [qa-remediation] — completed production-build endpoint and browser QA for focused remediation PRs, including desktop and exact 360px/390px mobile widths — functional acceptance checks pass and mobile horizontal overflow is fixed.
2026-12-12 20:54 WIB — [the-house] [qa-remediation] — prioritized live trader and wallet evidence ahead of optional token enrichment under one bounded concurrency schedule — lint, typecheck, 69 tests, and production build pass locally.
2026-12-13 10:47 WIB — [diagnosis] — measured live schema-version-1 snapshot and schema-version-2 diagnostic refresh distribution; identified stale copied snapshot wrapper as the publication blocker — diagnosis complete before code change.
2026-12-13 10:48 WIB — [code] — changed snapshot systemd execution to the release-local validated wrapper and documented the no-stale-copy rule — lint, typecheck, and 76 tests pass.
2026-12-13 10:48 WIB — [e2e] — ran production build and local endpoints against a schema-version-2 diagnostic snapshot — homepage repeat winners non-empty, token page 200, weekly 200, wallet valid 200 with evidence rows, invalid wallet 400.
2026-12-13 12:38 WIB — [code] — rendered validated per-token evidence rows on wallet detail pages without repeating aggregate enrichment values — lint, typecheck, and 76 tests pass.
2026-12-13 12:38 WIB — [e2e] — opened every homepage top-five qualified wallet locally against real schema-version-2 diagnostic data — wallet pages return 200 with 5, 3, 12, 3, and 4 evidence rows.
