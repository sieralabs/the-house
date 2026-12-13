# @sieralabsthehouse/mcp

Stdio MCP server for The House public read-only snapshot API.

The server answers MCP `initialize` and `tools/list` messages and exposes four read-only tools:

- `watchlist` — qualified repeat-winner rows from the current snapshot.
- `tokens` — token evidence search and pagination.
- `weekly` — weekly report data, coverage summary, and limitations.
- `wallet` — wallet verdict and validated per-token evidence rows for a Solana address.

## Run

```sh
npm run build
npm start
```

The server uses `https://the-house.sieralabs.com` by default. For a local deployment:

```sh
HOUSE_BASE_URL=http://localhost:3000 npm start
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

The server uses newline-delimited JSON-RPC over stdio, as required by MCP stdio transport. Tool results are returned as JSON text content. API errors are returned as tool errors rather than fabricated data.

## Data boundaries

- `winRatePercent` is always `null`; the current snapshot does not support a complete outcome denominator.
- Token coverage is partial. In the 13 December 2026 schema-version-2 snapshot, House-sold coverage is `0/300` and must remain unavailable.
- Every API payload includes `generatedAt`, `source`, `analysisWindow`, and `coverage`; clients should surface those limits.

This package has no `workspace:*` dependency and is not published by repository automation.
