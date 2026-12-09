# Concentration check

- **Run date:** 2026-12-09 UTC
- **Environment:** VPS runtime environment
- **Source:** CoinGecko Onchain API, Solana pools and top-traders endpoints
- **Token selection:** 10 eligible non-SOL, non-stablecoin tokens from the first Solana pool page, ordered by the provider response
- **Top-trader observations:** 70
- **Unique wallets:** 68
- **Wallets repeated across at least two tokens:** 2
- **Repeated-observation share:** 5.71%
- **API requests:** 11 total (1 pool-selection request and 10 top-trader requests)
- **Decision:** `PROCEED_THE_HOUSE`

The decision is a product gate, not a claim about total market profit. Wallet addresses and credentials are intentionally excluded from this document. The full production pipeline must repeat the analysis over the intended token universe and 30-day window before publishing final analytics.
