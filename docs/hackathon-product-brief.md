# The House — hackathon product brief

## Product in one sentence

The House shows which Solana wallets repeatedly rank among top traders across tokens, then helps a wallet holder understand whether they became exit liquidity for those repeat winners.

## 1. Real problem

Solana traders can see individual token charts, wallets, and transaction histories, but they struggle to identify repeat winners across many tokens. A user may enter a token after profitable wallets have already exited, yet has no simple way to compare those wallets with their own trading outcome.

The House turns fragmented on-chain and market data into one evidence-based answer: which wallets keep winning across tokens, how much of the top-trader profit they represent, and whether the user’s wallet traded on the losing side.

## 2. Primary user and situation

The primary user is an active or recently active Solana trader who wants to review a token or wallet after a trade. The key moment is after the user notices that a token moved against them and wants to know whether the same wallets repeatedly benefited from that pattern.

A secondary user is a researcher, journalist, community analyst, or serious trader who needs a repeatable weekly view of Solana long-tail behavior without manually opening many explorers and token pages.

## 3. Measurable benefit

The House should reduce a multi-step investigation into one short flow. The target outcome is that a new user can open the dashboard, understand the main finding, inspect a token or repeat-winner wallet, and run a read-only wallet check in under two minutes.

The product must measure and display request count, snapshot freshness, token coverage, wallet coverage, and data warnings. It must never describe “share of top-trader profit” as total market profit.

## 4. Simple solution and demo promise

A user opens The House, sees repeat winners across the analyzed Solana token set, opens a token card to inspect overlap, connects a wallet for a read-only message sign-in, and receives an evidence-backed verdict with the supporting tokens and PnL records.

The demo should show one complete path: dashboard → repeat winner → token evidence → wallet check → shareable result.

## 5. What is new

The novelty is the combination of cross-token wallet recurrence, profit-share framing, and a personal exit-liquidity check in one workflow. Existing explorers usually focus on one wallet, one token, or raw transactions. The House focuses on repeated behavior across the long tail and translates it into a user-specific explanation.

## 6. Differentiation

Users choose The House when they need a cross-token pattern rather than another single-token chart. The product does not offer copy-trading, alerts, buy links, or guessed wallet identities. It provides transparent evidence, CoinGecko-provided labels when available, and explorer links for verification.

## 7. End-to-end demo requirements

The main demo path must use a real, versioned snapshot produced by the server-side pipeline. The dashboard must show real token and wallet records, token overlap, repeat-winner qualification, and top-trader profit share. The wallet route must validate the wallet input, perform read-only message sign-in, load evidence, and render a deterministic verdict or a clear insufficient-data state.

Every primary button must either complete its action or explain why the action is unavailable. Fixture mode is acceptable for development, but it must be visibly labeled and must never be presented as live analytics.

## 8. Sponsor technology: CoinGecko

CoinGecko is a core data provider, not a README mention. The product uses CoinGecko Onchain data to select Solana pools/tokens, retrieve top traders, and support token market context and PnL analysis. The key remains server-side on the VPS. CI and browser bundles never receive the key and never call live endpoints.

The initial VPS concentration gate used 11 requests across 10 eligible tokens and found two wallets repeated across at least two tokens, with a 5.71% repeated-observation share. This supports continuing with The House, but it is only a product gate; the final 30-day snapshot must cover the intended token universe before publication.

## 9. Product quality

The app must be fast on mobile and desktop, render a clear first screen, and provide loading, empty, error, stale-data, and partial-data states. Snapshot reads should be cached and versioned. Long lists need stable keys and bounded rendering. Wallet input needs validation and a clear invalid-address message. The dashboard must remain understandable without a tutorial.

## 10. Security and honesty

Secrets live only in the VPS environment and are never committed, logged, sent to the browser, or included in a Docker image. All upstream responses are runtime-validated. The snapshot job enforces a hard request budget, bounded concurrency, retry limits, pagination limits, idempotency, and atomic publication.

The app must label fixture, partial, stale, and live provenance. It must disclose the analysis window, token coverage, quote currency, PnL method, missing-data policy, and known limitations. It must not invent wallet identities, profits, users, transactions, or performance.

## 11. Business value

The initial business model is a paid research and intelligence layer for active traders, communities, analysts, and small funds. A free public snapshot can show a limited weekly view. Paid plans could provide deeper token coverage, longer history, exports, saved wallet comparisons, and team reports without offering execution or copy-trading.

User acquisition can start with shareable result cards, weekly public reports, community posts, and analyst partnerships. The recurring value is the daily snapshot and weekly comparison, not a one-time chart.

## 12. Real-user potential

The product can be used by anyone with a Solana wallet and a browser. Distribution starts with a public live dashboard, shareable wallet cards, public methodology, and weekly reports. The recurring job is to refresh the evidence and let users compare the current period with prior snapshots.

## 13. Documentation requirements

The README must explain local setup, fixture mode, runtime environment variables, server/client boundaries, architecture, CoinGecko usage, Solana usage, snapshot scheduling, request budget, data freshness, known limitations, VPS deployment, rollback, screenshots, and demo instructions.

The repository must include screenshots or GIFs that match the live product. Documentation must state which parts were built during the hackathon and which foundation existed before work began.

## 14. Proof of hackathon work

The repository started with a minimal Next.js and CI foundation. During the hackathon, the team added the analytics contracts and pipeline, concentration gate, dashboard and wallet-result shell, snapshot tests, VPS Docker/systemd deployment, health checks, rollback handling, and quality gates. The submission should link the relevant commits and PRs without overstating unfinished work.

## 15. Demo pitch

The pitch order is: traders cannot see repeat winners across tokens; active Solana traders need this after a loss or suspicious exit; The House maps recurring wallets and checks the user’s own wallet; CoinGecko supplies the core on-chain market and trader data; the pipeline creates a bounded daily snapshot; the user receives evidence instead of a black-box score; the business grows through recurring reports and paid research depth.

The video should be no longer than three minutes and should show a new-user flow without narration that depends on hidden developer steps.

## 16. Submission package

The submission must contain a live application URL, public repository URL, short demo video, two to four screenshots or GIFs, a consistent product description, methodology link, sponsor technology explanation, and known-limitations statement. All links must point to the same current product version.

## 17. Judge test

A clean-browser test must start from the live link. A tester should understand the headline in ten seconds, identify the analyzed period and data source, open a token or repeat-winner detail, run the wallet flow with a valid Solana address, and understand the verdict without assistance. The tester must also see a useful response for invalid input, missing snapshot data, stale data, and upstream failure.

## 18. Final acceptance questions

The House is ready only when the answer to each question is yes: Is the product useful to a real Solana trader? Does the main flow work with real data? Is CoinGecko essential to the result? Is the cross-token recurrence plus personal wallet explanation distinct? Can the value be shown in a short demo? Would a user return for the next snapshot? Is there a credible paid research path? Will the judge remember the phrase “which wallets keep winning, and was I their exit liquidity?”

## Build priorities after this brief

First, replace the development fixture with a real versioned daily snapshot over the approved token universe and 30-day window. Second, finish the wallet read-only message-sign-in flow and deterministic verdict evidence. Third, validate the full mobile demo path with a clean browser. Fourth, capture matching screenshots and finalize the README, methodology, and submission copy. Fifth, run the release checklist, real endpoint E2E, VPS health check, rollback drill, and final CodeRabbit/CI review before submission.
