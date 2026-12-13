# @sieralabsthehouse/sdk

Typed TypeScript client for The House public read-only snapshot API.

The default base URL is the live deployment:

```ts
import { HouseClient } from "@sieralabsthehouse/sdk";

const client = new HouseClient();

const watchlist = await client.watchlist();
for (const wallet of watchlist.wallets) {
  console.log(wallet.rank, wallet.address, wallet.realizedPnlUsd, wallet.positiveTokenCount);
}

const tokens = await client.tokens({ search: "GAS", page: 1, pageSize: 10 });
const weekly = await client.weekly();
const wallet = await client.wallet(watchlist.wallets[0].address);
```

For a local or staging deployment:

```ts
const client = new HouseClient({ baseUrl: "http://localhost:3000" });
```

## Live example

Build the SDK, then run the example against the default live base URL:

```sh
npm run build
npm run example
```

The example prints real snapshot rows returned by the live API: top repeat winners, token coverage, and the first winner's evidence-row count. For endpoint development, `HOUSE_BASE_URL=http://localhost:3000 npm run example` uses the same example against a local server.

## Data boundaries

The client passes through the snapshot contract without filling gaps:

- `winRatePercent` is always `null`; the current snapshot does not support a complete per-wallet outcome denominator.
- Token coverage can be partial. At the 13 December 2026 schema-version-2 snapshot, House-sold coverage is `0/300`, so clients must render that metric as unavailable rather than inferring it.
- Responses include `generatedAt`, `source`, `analysisWindow`, and `coverage`; use those fields when displaying freshness and limitations.

This package is not published by the repository automation. Version and publication decisions remain operator-controlled.
