# @sieralabsthehouse/mcp

Stdio MCP server for The House public read-only snapshot API.

The server answers MCP `initialize` and `tools/list` messages and exposes five read-only tools (also hosted zero-install at `POST https://the-house.sieralabs.com/api/mcp`):

- `watchlist` — qualified repeat-winner rows from the current snapshot.
- `tokens` — token evidence search and pagination.
- `weekly` — weekly report data, coverage summary, and limitations.
- `wallet` — wallet verdict and validated per-token evidence rows for a Solana address.
- `wallet_rpc` — on-demand live Solana RPC inspection of closed swap round-trips and sampled closed win rate (5-minute cache).

## Run

```sh
npm run build
node dist/index.js
```

The server uses `https://the-house.sieralabs.com` by default. For a local deployment:

```sh
HOUSE_BASE_URL=http://localhost:3000 node dist/index.js
```

## MCP client configuration example

```json
{
  "mcpServers": {
    "the-house": {
      "command": "node",
      "args": ["/path/to/the-house/mcp/dist/index.js"],
      "env": {}
    }
  }
}
```

## Protocol notes

The server uses newline-delimited JSON-RPC over stdio, as required by MCP stdio transport. Invalid tool-call parameters return JSON-RPC `-32602`; API execution failures are returned as tool errors rather than fabricated data. Launch the server through direct `node` execution so stdout remains reserved for JSON-RPC messages.

## Data boundaries

- `winRatePercent` is always `null`; the current snapshot does not support a complete outcome denominator.
- Token coverage is partial. In the 13 December 2026 schema-version-2 snapshot, House-sold coverage is `0/300` and must remain unavailable.
- Every API payload includes `generatedAt`, `source`, `analysisWindow`, and `coverage`; clients should surface those limits.

This package has no `workspace:*` dependency and is not published by repository automation.
