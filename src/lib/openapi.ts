import {
  API_TIERS,
  USDC_MINT_MAINNET,
} from "@/lib/server/billing/constants";

export interface OpenApiSpec {
  openapi: "3.0.3";
  info: {
    title: string;
    version: string;
    description: string;
    license: { name: string; url: string };
  };
  servers: Array<{ url: string; description: string }>;
  tags: Array<{ name: string; description: string }>;
  components: {
    securitySchemes: Record<string, unknown>;
    schemas: Record<string, unknown>;
  };
  paths: Record<string, Record<string, unknown>>;
}

function errorResponse(description: string) {
  return {
    description,
    content: {
      "application/json": {
        schema: { $ref: "#/components/schemas/ErrorResponse" },
      },
    },
  };
}

function jsonContent(ref: string, description: string) {
  return {
    description,
    content: {
      "application/json": {
        schema: { $ref: ref },
      },
    },
  };
}

export function buildOpenApiSpec(baseUrl = "https://the-house.sieralabs.com"): OpenApiSpec {
  const normalizedBase = baseUrl.replace(/\/+$/, "");

  return {
    openapi: "3.0.3",
    info: {
      title: "The House API",
      version: "0.1.0",
      description: [
        "Read-only Solana wallet intelligence API serving versioned CoinGecko snapshots, repeat-winner screens (N >= 3 distinct positive mints with statistical outlier holdback), on-click live Solana RPC swap verification, read-only Ed25519 wallet authentication, and Mainnet USDC API key billing.",
        "",
        "All public read endpoints (`GET /api/watchlist`, `GET /api/tokens`, `GET /api/weekly`, `GET /api/wallet/{address}`) run without transaction signing, carry snapshot provenance (`generatedAt`, `source`, `analysisWindow`, `coverage`), and accept optional metered API keys via `X-API-Key` or `Authorization: Bearer th_live_...`.",
      ].join("\n"),
      license: {
        name: "MIT",
        url: "https://github.com/sieralabs/the-house",
      },
    },
    servers: [
      { url: "/", description: "Current host (same-origin)" },
      { url: normalizedBase, description: "Primary deployment host" },
      { url: "http://localhost:3000", description: "Local Next.js / Docker host" },
    ],
    tags: [
      { name: "Public Snapshot API", description: "Metered read-only snapshot endpoints exposed by SDK and MCP." },
      { name: "Wallet Inspection", description: "Snapshot verdict check, on-click live Solana RPC inspection, share text, and read-only Ed25519 sign-in." },
      { name: "API Keys & USDC Billing", description: "SIWS session auth, Mainnet USDC pass intents/confirmation, and th_live_* key lifecycle." },
      { name: "System & Docs", description: "Service health, OpenAPI JSON specification, and interactive Swagger UI." },
    ],
    components: {
      securitySchemes: {
        ApiKeyHeader: {
          type: "apiKey",
          in: "header",
          name: "X-API-Key",
          description: "The House API key (`th_live_...`). Free Explorer / 14-day Pro Trial / paid passes issued via /api/billing/keys.",
        },
        BearerAuth: {
          type: "http",
          scheme: "bearer",
          description: "Bearer token using a `th_live_...` API key.",
        },
        SessionCookie: {
          type: "apiKey",
          in: "cookie",
          name: "house_billing_session",
          description: "HttpOnly SIWS session cookie set by `POST /api/billing/auth/verify`.",
        },
      },
      schemas: {
        ErrorResponse: {
          type: "object",
          required: ["error"],
          properties: {
            error: { type: "string" },
            code: { type: "string" },
            generatedAt: { type: "string", nullable: true },
            source: { type: "string", enum: ["fixture", "coingecko"] },
            analysisWindow: { type: "string" },
            coverage: { $ref: "#/components/schemas/SnapshotCoverage" },
          },
        },
        SnapshotCoverage: {
          type: "object",
          nullable: true,
          properties: {
            targetUniverse: { type: "integer" },
            candidateCount: { type: "integer" },
            validatedTokenCount: { type: "integer" },
            pagesFetched: { type: "integer" },
            pageLimit: { type: "integer" },
            complete: { type: "boolean" },
            gaps: { type: "array", items: { type: "string" } },
          },
        },
        HealthResponse: {
          type: "object",
          required: ["status", "service", "snapshot"],
          properties: {
            status: { type: "string", enum: ["ok"] },
            service: { type: "string", enum: ["the-house"] },
            snapshot: {
              type: "object",
              required: ["available", "generatedAt", "source"],
              properties: {
                available: { type: "boolean" },
                generatedAt: { type: "string", nullable: true },
                source: { type: "string", enum: ["fixture", "coingecko"] },
              },
            },
          },
        },
        PublicWalletRow: {
          type: "object",
          required: ["rank", "snapshotRank", "address", "realizedPnlUsd", "winRatePercent", "tokenCount", "positiveTokenCount", "evidenceRows"],
          properties: {
            rank: { type: "integer" },
            snapshotRank: { type: "integer" },
            address: { type: "string" },
            realizedPnlUsd: { type: "number", nullable: true },
            winRatePercent: { type: "number", nullable: true, enum: [null], description: "Always null on snapshots; complete outcome denominator is unavailable." },
            tokenCount: { type: "integer" },
            positiveTokenCount: { type: "integer" },
            evidenceRows: { type: "integer" },
          },
        },
        PublicWatchlistResponse: {
          type: "object",
          required: ["generatedAt", "source", "analysisWindow", "coverage", "qualification", "totalQualified", "excludedOutliers", "wallets"],
          properties: {
            generatedAt: { type: "string", nullable: true },
            source: { type: "string", enum: ["fixture", "coingecko"] },
            analysisWindow: { type: "string" },
            coverage: { $ref: "#/components/schemas/SnapshotCoverage" },
            qualification: {
              type: "object",
              properties: {
                minimumPositiveTokens: { type: "integer", enum: [3] },
                positiveAggregatePnlRequired: { type: "boolean", enum: [true] },
                statisticalOutliersExcluded: { type: "boolean", enum: [true] },
              },
            },
            totalQualified: { type: "integer" },
            excludedOutliers: { type: "integer" },
            wallets: { type: "array", items: { $ref: "#/components/schemas/PublicWalletRow" } },
          },
        },
        TokenSnapshot: {
          type: "object",
          required: ["id", "symbol", "name", "priceUsd", "priceChange24hPercent", "marketCapUsd"],
          properties: {
            id: { type: "string" },
            symbol: { type: "string" },
            name: { type: "string" },
            priceUsd: { type: "number", nullable: true },
            priceChange24hPercent: { type: "number", nullable: true },
            marketCapUsd: { type: "number", nullable: true },
            mint: { type: "string", nullable: true },
            houseSoldPercent: { type: "number", nullable: true },
            labelled: { type: "boolean", nullable: true },
            evidenceRows: { type: "integer" },
            ohlcv: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  time: { type: "string" },
                  open: { type: "number" },
                  high: { type: "number" },
                  low: { type: "number" },
                  close: { type: "number" },
                  volume: { type: "number" },
                },
              },
            },
            holders: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  time: { type: "string" },
                  count: { type: "integer" },
                },
              },
            },
            topHolders: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  address: { type: "string" },
                  sharePercent: { type: "number", nullable: true },
                },
              },
            },
          },
        },
        PublicTokensResponse: {
          type: "object",
          required: ["generatedAt", "source", "analysisWindow", "coverage", "query", "total", "totalPages", "coverageCounts", "tokens"],
          properties: {
            generatedAt: { type: "string", nullable: true },
            source: { type: "string", enum: ["fixture", "coingecko"] },
            analysisWindow: { type: "string" },
            coverage: { $ref: "#/components/schemas/SnapshotCoverage" },
            query: {
              type: "object",
              properties: {
                search: { type: "string" },
                page: { type: "integer" },
                pageSize: { type: "integer" },
              },
            },
            total: { type: "integer" },
            totalPages: { type: "integer" },
            coverageCounts: {
              type: "object",
              properties: {
                ohlcvPaths: { type: "integer" },
                topHolderSnapshots: { type: "integer" },
                houseSold: { type: "integer" },
                totalTokens: { type: "integer" },
              },
            },
            tokens: { type: "array", items: { $ref: "#/components/schemas/TokenSnapshot" } },
          },
        },
        PublicWeeklyResponse: {
          type: "object",
          required: ["generatedAt", "source", "analysisWindow", "coverage", "repeatWinnerScreen", "profitShare", "coverageSummary", "limitations"],
          properties: {
            generatedAt: { type: "string", nullable: true },
            source: { type: "string", enum: ["fixture", "coingecko"] },
            analysisWindow: { type: "string" },
            coverage: { $ref: "#/components/schemas/SnapshotCoverage" },
            repeatWinnerScreen: {
              type: "object",
              properties: {
                minimumPositiveTokens: { type: "integer", enum: [3] },
                winners: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      address: { type: "string" },
                      positiveTokenCount: { type: "integer" },
                      realizedPnlUsd: { type: "number", nullable: true },
                      winRatePercent: { type: "number", nullable: true, enum: [null] },
                    },
                  },
                },
              },
            },
            profitShare: {
              type: "object",
              properties: {
                value: { type: "number", nullable: true },
                label: { type: "string" },
                detail: { type: "string" },
              },
            },
            coverageSummary: {
              type: "object",
              properties: {
                targetUniverse: { type: "integer", nullable: true },
                validatedTokenCount: { type: "integer", nullable: true },
                pagesFetched: { type: "integer", nullable: true },
                complete: { type: "boolean", nullable: true },
                gaps: { type: "array", items: { type: "string" } },
              },
            },
            limitations: { type: "array", items: { type: "string" } },
          },
        },
        WalletEvidence: {
          type: "object",
          nullable: true,
          properties: {
            address: { type: "string" },
            analysisWindow: { type: "string" },
            quoteCurrency: { type: "string", enum: ["USD"] },
            pnlMethod: { type: "string", enum: ["realized trade PnL from snapshot"] },
            observations: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  tokenId: { type: "string" },
                  tokenSymbol: { type: "string" },
                  userPnlUsd: { type: "number", nullable: true },
                  repeatWinnerPnlUsd: { type: "number", nullable: true },
                  userExitedBeforeWinner: { type: "boolean", nullable: true },
                },
              },
            },
          },
        },
        PublicWalletResponse: {
          type: "object",
          required: ["generatedAt", "source", "analysisWindow", "coverage", "address", "verdict", "reason", "qualifiedRepeatWinner", "wallet", "evidence"],
          properties: {
            generatedAt: { type: "string", nullable: true },
            source: { type: "string", enum: ["fixture", "coingecko"] },
            analysisWindow: { type: "string" },
            coverage: { $ref: "#/components/schemas/SnapshotCoverage" },
            address: { type: "string" },
            verdict: { type: "string", enum: ["qualified-exit-liquidity", "not-qualified", "insufficient-data"] },
            reason: { type: "string" },
            qualifiedRepeatWinner: { type: "boolean" },
            wallet: {
              type: "object",
              nullable: true,
              properties: {
                address: { type: "string" },
                rank: { type: "integer" },
                realizedPnlUsd: { type: "number", nullable: true },
                winRatePercent: { type: "number", nullable: true, enum: [null] },
                tokenCount: { type: "integer" },
                positiveTokenCount: { type: "integer" },
              },
            },
            evidence: { $ref: "#/components/schemas/WalletEvidence" },
          },
        },
        WalletCheckResponse: {
          type: "object",
          required: ["ok", "verdict", "evidence", "snapshot", "reason", "summary"],
          properties: {
            ok: { type: "boolean", enum: [true] },
            verdict: { type: "string", enum: ["qualified-exit-liquidity", "not-qualified", "insufficient-data"] },
            evidence: { $ref: "#/components/schemas/WalletEvidence" },
            snapshot: {
              type: "object",
              properties: {
                generatedAt: { type: "string", nullable: true },
                source: { type: "string", enum: ["fixture", "coingecko"] },
                analysisWindow: { type: "string" },
              },
            },
            reason: { type: "string" },
            summary: {
              type: "object",
              nullable: true,
              properties: {
                watchlistRank: { type: "integer", nullable: true },
                snapshotRank: { type: "integer" },
                totalWallets: { type: "integer" },
                realizedPnlUsd: { type: "number", nullable: true },
                tokenCount: { type: "integer" },
              },
            },
          },
        },
        WalletRpcReport: {
          type: "object",
          required: ["ok", "address", "source", "cached", "checkedAt", "solBalance", "txScanned", "closedRoundTrips", "positions"],
          properties: {
            ok: { type: "boolean", enum: [true] },
            address: { type: "string" },
            source: { type: "string", enum: ["solana-rpc"] },
            cached: { type: "boolean" },
            checkedAt: { type: "string", format: "date-time" },
            solBalance: { type: "number" },
            activeTokenCount: { type: "integer", nullable: true },
            txScanned: { type: "integer" },
            windowHours: { type: "number" },
            latestSignature: { type: "string", nullable: true },
            openMintsCount: { type: "integer" },
            closedRoundTrips: { type: "integer" },
            classifiedRoundTrips: { type: "integer" },
            winningRoundTrips: { type: "integer" },
            sampledWinRatePercent: { type: "number", nullable: true },
            totalClosedNetSol: { type: "number" },
            totalClosedNetStableUsd: { type: "number" },
            positions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  mint: { type: "string" },
                  symbol: { type: "string" },
                  logoUrl: { type: "string", nullable: true },
                  inSnapshot: { type: "boolean" },
                  buys: { type: "integer" },
                  sells: { type: "integer" },
                  netSol: { type: "number" },
                  netStableUsd: { type: "number" },
                  hadSolLeg: { type: "boolean" },
                  won: { type: "boolean", nullable: true },
                },
              },
            },
          },
        },
        BillingStatusResponse: {
          type: "object",
          properties: {
            ok: { type: "boolean", enum: [true] },
            treasury: { type: "string", description: "Configured Solana Mainnet treasury public key." },
            treasuryUsdcAta: { type: "string" },
            usdcMint: { type: "string", example: USDC_MINT_MAINNET },
            tiers: {
              type: "array",
              example: Object.values(API_TIERS),
              items: { type: "object" },
            },
            stats: { type: "object" },
          },
        },
        McpJsonRpcRequest: {
          type: "object",
          required: ["jsonrpc", "method"],
          properties: {
            jsonrpc: { type: "string", enum: ["2.0"] },
            id: { oneOf: [{ type: "string", nullable: true }, { type: "number" }] },
            method: {
              type: "string",
              example: "tools/list",
              description: "MCP JSON-RPC method (`initialize`, `notifications/initialized`, `ping`, `tools/list`, `tools/call`).",
            },
            params: { type: "object", additionalProperties: true },
          },
        },
        McpJsonRpcResponse: {
          type: "object",
          required: ["jsonrpc"],
          properties: {
            jsonrpc: { type: "string", enum: ["2.0"] },
            id: { oneOf: [{ type: "string", nullable: true }, { type: "number" }] },
            result: { type: "object", additionalProperties: true },
            error: {
              type: "object",
              properties: {
                code: { type: "integer" },
                message: { type: "string" },
                data: { type: "object", additionalProperties: true },
              },
            },
          },
        },
      },
    },
    paths: {
      "/api/health": {
        get: {
          tags: ["System & Docs"],
          summary: "Service health and active snapshot provenance",
          responses: {
            "200": jsonContent("#/components/schemas/HealthResponse", "Health status and snapshot metadata"),
          },
        },
      },
      "/api/docs": {
        get: {
          tags: ["System & Docs"],
          summary: "Interactive Swagger UI rendered from /api/docs/json",
          responses: {
            "200": {
              description: "Swagger UI HTML page",
              content: { "text/html": { schema: { type: "string" } } },
            },
          },
        },
      },
      "/api/docs/json": {
        get: {
          tags: ["System & Docs"],
          summary: "OpenAPI 3.0.3 JSON specification for The House",
          responses: {
            "200": {
              description: "OpenAPI 3.0.3 JSON document",
              content: { "application/json": { schema: { type: "object" } } },
            },
          },
        },
      },
      "/api/watchlist": {
        get: {
          tags: ["Public Snapshot API"],
          summary: "List qualified repeat winners (N >= 3 distinct positive mints)",
          description: "Returns qualified repeat winners excluding statistical outliers. Supports optional API key metering via X-API-Key or Bearer token.",
          security: [{}, { ApiKeyHeader: [] }, { BearerAuth: [] }],
          parameters: [
            {
              name: "limit",
              in: "query",
              required: false,
              schema: { type: "integer", minimum: 1, maximum: 50, default: 12 },
              description: "Maximum wallets to return (clamped to 1..50).",
            },
            {
              name: "sort",
              in: "query",
              required: false,
              schema: { type: "string", enum: ["recurrence", "pnl"], default: "recurrence" },
              description: "Order by distinct positive token count (`recurrence`) or realized PnL (`pnl`).",
            },
          ],
          responses: {
            "200": jsonContent("#/components/schemas/PublicWatchlistResponse", "Qualified repeat-winner watchlist"),
            "401": errorResponse("Invalid or revoked API key"),
            "429": errorResponse("Minute RPM or monthly quota exceeded"),
          },
        },
      },
      "/api/tokens": {
        get: {
          tags: ["Public Snapshot API"],
          summary: "Search and paginate covered Solana token snapshots",
          security: [{}, { ApiKeyHeader: [] }, { BearerAuth: [] }],
          parameters: [
            { name: "search", in: "query", required: false, schema: { type: "string" }, description: "Case-insensitive filter against id, symbol, name, or mint." },
            { name: "page", in: "query", required: false, schema: { type: "integer", minimum: 1, default: 1 } },
            { name: "pageSize", in: "query", required: false, schema: { type: "integer", minimum: 1, maximum: 100, default: 25 } },
          ],
          responses: {
            "200": jsonContent("#/components/schemas/PublicTokensResponse", "Paginated token snapshots and evidence coverage counts"),
            "400": errorResponse("Invalid pagination parameters"),
            "401": errorResponse("Invalid or revoked API key"),
            "429": errorResponse("Rate limit exceeded"),
          },
        },
      },
      "/api/weekly": {
        get: {
          tags: ["Public Snapshot API"],
          summary: "Get snapshot summary, top-trader profit share, coverage gaps, and limitations",
          security: [{}, { ApiKeyHeader: [] }, { BearerAuth: [] }],
          responses: {
            "200": jsonContent("#/components/schemas/PublicWeeklyResponse", "Weekly evidence report payload"),
            "401": errorResponse("Invalid or revoked API key"),
            "429": errorResponse("Rate limit exceeded"),
          },
        },
      },
      "/api/wallet/{address}": {
        get: {
          tags: ["Public Snapshot API"],
          summary: "Get wallet verdict and per-token evidence from the current snapshot",
          security: [{}, { ApiKeyHeader: [] }, { BearerAuth: [] }],
          parameters: [
            {
              name: "address",
              in: "path",
              required: true,
              schema: { type: "string", minLength: 32, maxLength: 44 },
              description: "Canonical Base58 Solana wallet address.",
            },
          ],
          responses: {
            "200": jsonContent("#/components/schemas/PublicWalletResponse", "Wallet verdict and per-token observations"),
            "400": errorResponse("Invalid Solana address"),
            "401": errorResponse("Invalid or revoked API key"),
            "429": errorResponse("Rate limit exceeded"),
          },
        },
      },
      "/api/mcp": {
        post: {
          tags: ["Public Snapshot API"],
          summary: "Streamable HTTP MCP JSON-RPC endpoint (watchlist, tokens, weekly, wallet, wallet_rpc)",
          description: "Zero-install remote MCP endpoint accepting single or batched JSON-RPC 2.0 requests (MCP 2025-06-18 / 2024-11-05). Supports optional X-API-Key or Bearer th_live_* metering on tools/call.",
          security: [{}, { ApiKeyHeader: [] }, { BearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  oneOf: [
                    { $ref: "#/components/schemas/McpJsonRpcRequest" },
                    {
                      type: "array",
                      minItems: 1,
                      maxItems: 20,
                      items: { $ref: "#/components/schemas/McpJsonRpcRequest" },
                    },
                  ],
                },
              },
            },
          },
          responses: {
            "200": {
              description: "JSON-RPC 2.0 MCP response (single object or batch array)",
              content: {
                "application/json": {
                  schema: {
                    oneOf: [
                      { $ref: "#/components/schemas/McpJsonRpcResponse" },
                      {
                        type: "array",
                        items: { $ref: "#/components/schemas/McpJsonRpcResponse" },
                      },
                    ],
                  },
                },
              },
            },
            "202": { description: "JSON-RPC notification accepted (no response body)" },
            "400": jsonContent("#/components/schemas/McpJsonRpcResponse", "Malformed JSON, invalid batch, or unsupported MCP-Protocol-Version"),
            "401": jsonContent("#/components/schemas/McpJsonRpcResponse", "Invalid or revoked API key"),
            "403": jsonContent("#/components/schemas/McpJsonRpcResponse", "Disallowed Origin or Host header"),
            "413": jsonContent("#/components/schemas/McpJsonRpcResponse", "Request body exceeds 16 KiB"),
            "429": jsonContent("#/components/schemas/McpJsonRpcResponse", "Rate limit or monthly quota exceeded"),
          },
        },
      },
      "/api/wallet/check": {
        post: {
          tags: ["Wallet Inspection"],
          summary: "Evaluate a wallet address against the published snapshot",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["address"],
                  properties: { address: { type: "string" } },
                },
              },
            },
          },
          responses: {
            "200": jsonContent("#/components/schemas/WalletCheckResponse", "Wallet verdict and snapshot rank summary"),
            "400": errorResponse("Invalid JSON or Solana address"),
            "413": errorResponse("Request body exceeds 512 bytes"),
          },
        },
      },
      "/api/wallet/rpc": {
        post: {
          tags: ["Wallet Inspection"],
          summary: "On-click live Solana RPC inspection of closed swap round-trips (5m cache)",
          security: [{}, { ApiKeyHeader: [] }, { BearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["address"],
                  properties: { address: { type: "string" } },
                },
              },
            },
          },
          responses: {
            "200": jsonContent("#/components/schemas/WalletRpcReport", "Live closed round-trip inspection report"),
            "400": errorResponse("Invalid JSON or Solana address"),
            "401": errorResponse("Invalid or revoked API key"),
            "413": errorResponse("Request body exceeds 512 bytes"),
            "429": errorResponse("Rate limit or monthly quota exceeded"),
            "502": errorResponse("Upstream Solana RPC unavailable"),
            "503": errorResponse("HELIUS_API_KEY not configured on server"),
          },
        },
      },
      "/api/wallet/share": {
        get: {
          tags: ["Wallet Inspection"],
          summary: "Generate shareable read-only verdict copy for a Solana wallet",
          parameters: [
            { name: "address", in: "query", required: true, schema: { type: "string" } },
          ],
          responses: {
            "200": {
              description: "Share text payload",
              content: { "application/json": { schema: { type: "object" } } },
            },
            "400": errorResponse("Invalid Solana address"),
          },
        },
      },
      "/api/wallet/sign-in": {
        get: {
          tags: ["Wallet Inspection"],
          summary: "Issue a read-only Ed25519 challenge nonce",
          responses: {
            "200": { description: "Issued nonce", content: { "application/json": { schema: { type: "object", properties: { nonce: { type: "string" } } } } } },
            "503": errorResponse("Read-only wallet sign-in not configured"),
          },
        },
        post: {
          tags: ["Wallet Inspection"],
          summary: "Verify a read-only Ed25519 signature for UI sign-in",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["address", "nonce", "message", "signatureBase64"],
                  properties: {
                    address: { type: "string" },
                    nonce: { type: "string" },
                    message: { type: "string" },
                    signatureBase64: { type: "string" },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Signature verified", content: { "application/json": { schema: { type: "object" } } } },
            "400": errorResponse("Invalid payload"),
            "401": errorResponse("Signature verification failed"),
            "413": errorResponse("Request body exceeds 4096 bytes"),
            "503": errorResponse("Read-only wallet sign-in not configured"),
          },
        },
      },
      "/api/billing/status": {
        get: {
          tags: ["API Keys & USDC Billing"],
          summary: "Get Mainnet USDC treasury, ATA, available API tiers, and aggregate billing stats",
          responses: {
            "200": jsonContent("#/components/schemas/BillingStatusResponse", "Public billing configuration and tier table"),
          },
        },
      },
      "/api/billing/auth/challenge": {
        post: {
          tags: ["API Keys & USDC Billing"],
          summary: "Create a Sign-In With Solana (SIWS) nonce challenge for billing",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { type: "object", required: ["wallet"], properties: { wallet: { type: "string" } } },
              },
            },
          },
          responses: {
            "200": { description: "SIWS challenge nonce and message", content: { "application/json": { schema: { type: "object" } } } },
            "400": errorResponse("Invalid JSON or wallet address"),
            "413": errorResponse("Request body exceeds 512 bytes"),
          },
        },
      },
      "/api/billing/auth/verify": {
        post: {
          tags: ["API Keys & USDC Billing"],
          summary: "Verify signed SIWS message and set HttpOnly session cookie",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["wallet", "nonce", "signature"],
                  properties: {
                    wallet: { type: "string" },
                    nonce: { type: "string" },
                    signature: { type: "string", description: "Base58-encoded Ed25519 signature" },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Authenticated session cookie issued", content: { "application/json": { schema: { type: "object" } } } },
            "400": errorResponse("Invalid payload"),
            "401": errorResponse("Challenge expired or invalid signature"),
            "413": errorResponse("Request body exceeds 1024 bytes"),
          },
        },
      },
      "/api/billing/auth/session": {
        get: {
          tags: ["API Keys & USDC Billing"],
          summary: "Inspect the current authenticated billing wallet session, active plan, keys, and intents",
          security: [{}, { SessionCookie: [] }],
          responses: {
            "200": { description: "Session status (`authenticated: boolean`)", content: { "application/json": { schema: { type: "object" } } } },
          },
        },
      },
      "/api/billing/auth/logout": {
        post: {
          tags: ["API Keys & USDC Billing"],
          summary: "Clear the billing session cookie",
          responses: {
            "200": { description: "Logged out", content: { "application/json": { schema: { type: "object", properties: { ok: { type: "boolean" } } } } } },
          },
        },
      },
      "/api/billing/blockhash": {
        get: {
          tags: ["API Keys & USDC Billing"],
          summary: "Fetch latest confirmed Solana Mainnet blockhash for USDC payment signing",
          responses: {
            "200": { description: "Confirmed blockhash and lastValidBlockHeight", content: { "application/json": { schema: { type: "object" } } } },
            "502": errorResponse("Unable to fetch Mainnet blockhash"),
          },
        },
      },
      "/api/billing/intent": {
        post: {
          tags: ["API Keys & USDC Billing"],
          summary: "Create a 30-minute pending USDC payment intent for Pro or Institutional tier",
          security: [{ SessionCookie: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { type: "object", required: ["tier"], properties: { tier: { type: "string", enum: ["pro", "institutional"] } } },
              },
            },
          },
          responses: {
            "201": { description: "Created billing intent with memo & treasury ATA", content: { "application/json": { schema: { type: "object" } } } },
            "400": errorResponse("Invalid tier or JSON"),
            "401": errorResponse("Billing SIWS session required"),
            "413": errorResponse("Request body exceeds 512 bytes"),
          },
        },
      },
      "/api/billing/confirm": {
        post: {
          tags: ["API Keys & USDC Billing"],
          summary: "Verify a Mainnet USDC transfer signature and activate the wallet plan",
          security: [{ SessionCookie: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["intentId", "txSignature"],
                  properties: {
                    intentId: { type: "string" },
                    txSignature: { type: "string" },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Payment confirmed on Mainnet and plan upgraded", content: { "application/json": { schema: { type: "object" } } } },
            "400": errorResponse("Invalid payload or transaction mismatch"),
            "401": errorResponse("Billing SIWS session required"),
            "404": errorResponse("Intent not found"),
            "413": errorResponse("Request body exceeds 1024 bytes"),
          },
        },
      },
      "/api/billing/keys": {
        get: {
          tags: ["API Keys & USDC Billing"],
          summary: "List active/revoked API keys and plan quota for the signed-in wallet",
          security: [{ SessionCookie: [] }],
          responses: {
            "200": { description: "Wallet plan and API keys", content: { "application/json": { schema: { type: "object" } } } },
            "401": errorResponse("Billing SIWS session required"),
          },
        },
        post: {
          tags: ["API Keys & USDC Billing"],
          summary: "Issue a new API key (optionally activating the 14-day Pro Trial once per wallet)",
          security: [{ SessionCookie: [] }],
          requestBody: {
            required: true,
            description: "JSON object payload (minimum `{}`).",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    label: { type: "string" },
                    activateTrial: { type: "boolean" },
                  },
                },
                example: {},
              },
            },
          },
          responses: {
            "201": { description: "Issued rawKey (shown once) and key metadata", content: { "application/json": { schema: { type: "object" } } } },
            "400": errorResponse("Invalid JSON or key limit exceeded (max 5 active)"),
            "401": errorResponse("Billing SIWS session required"),
            "409": errorResponse("Pro trial already activated for this wallet"),
            "413": errorResponse("Request body exceeds 512 bytes"),
          },
        },
        delete: {
          tags: ["API Keys & USDC Billing"],
          summary: "Revoke an issued API key by id",
          description: "Pass `id` as a query parameter (or JSON `{ id }` for legacy callers).",
          security: [{ SessionCookie: [] }],
          parameters: [
            {
              name: "id",
              in: "query",
              required: true,
              schema: { type: "string" },
              description: "ID of the issued API key to revoke.",
            },
          ],
          responses: {
            "200": { description: "API key revoked", content: { "application/json": { schema: { type: "object" } } } },
            "400": errorResponse("Invalid key id or JSON"),
            "401": errorResponse("Billing SIWS session required"),
            "404": errorResponse("Key not found"),
          },
        },
      },
    },
  };
}
