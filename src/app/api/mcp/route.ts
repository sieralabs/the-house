import { NextResponse } from "next/server";
import { publicTokens, publicWallet, publicWatchlist, publicWeekly } from "@/lib/public-api";
import { getBillingKeystore } from "@/lib/server/billing/keystore";
import { extractApiKey } from "@/lib/server/billing/meter";
import {
  HeliusConfigError,
  HeliusRateLimitError,
  inspectWalletViaHeliusRpc,
} from "@/lib/server/helius-wallet";
import { readJsonBody, RequestBodyTooLargeError } from "@/lib/server/request-body";
import { getSnapshot } from "@/lib/server/snapshot";
import { isValidSolanaAddress } from "@/lib/wallet";
import {
  handleMcpMessage,
  SUPPORTED_PROTOCOL_VERSIONS,
  type HouseMcpClient,
} from "../../../../mcp/src/index";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BODY_BYTES = 16 * 1024;
const MAX_BATCH_REQUESTS = 20;
const MAX_ANON_BATCH_WALLET_RPC = 2;

const ALLOWED_HOSTS = new Set([
  "the-house.sieralabs.com",
  "localhost",
  "127.0.0.1",
  "[::1]",
  "::1",
  ...(process.env.NODE_ENV === "test" ? ["example.test"] : []),
]);

function normalizeHostHeader(rawHost: string): string {
  const trimmed = rawHost.trim().toLowerCase();
  if (trimmed.startsWith("[")) {
    const closeIdx = trimmed.indexOf("]");
    return closeIdx >= 0 ? trimmed.slice(0, closeIdx + 1) : trimmed;
  }
  const colonIdx = trimmed.indexOf(":");
  return colonIdx >= 0 ? trimmed.slice(0, colonIdx) : trimmed;
}

function isLoopbackHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]" || hostname === "::1";
}

function isValidRequestOriginAndHost(request: Request): boolean {
  const rawHost = request.headers.get("host");
  const requestHost = rawHost !== null
    ? normalizeHostHeader(rawHost)
    : new URL(request.url).hostname.toLowerCase();
  if (rawHost !== null && !ALLOWED_HOSTS.has(requestHost)) {
    return false;
  }
  const rawOrigin = request.headers.get("origin");
  if (rawOrigin !== null) {
    try {
      const parsed = new URL(rawOrigin);
      const originHost = parsed.hostname.toLowerCase();
      if (!ALLOWED_HOSTS.has(originHost) || originHost !== requestHost) {
        return false;
      }
      if (parsed.protocol === "https:") return !isLoopbackHost(originHost);
      if (parsed.protocol === "http:") return isLoopbackHost(originHost);
      return false;
    } catch {
      return false;
    }
  }
  return true;
}

function createServerMcpClient(options: { authenticated: boolean; request: Request }): HouseMcpClient {
  return {
    watchlist: async () => publicWatchlist(getSnapshot(), 12, "recurrence"),
    tokens: async (query) => {
      const page = typeof query.page === "number" && Number.isInteger(query.page) && query.page >= 1 ? query.page : 1;
      const pageSize = typeof query.pageSize === "number" && Number.isInteger(query.pageSize)
        ? Math.min(100, Math.max(1, query.pageSize))
        : 25;
      return publicTokens(getSnapshot(), {
        search: (query.search ?? "").trim().toLowerCase(),
        page,
        pageSize,
      });
    },
    weekly: async () => publicWeekly(getSnapshot()),
    wallet: async (address) => {
      if (!isValidSolanaAddress(address)) {
        throw new Error("Enter a valid Solana address.");
      }
      return publicWallet(getSnapshot(), address);
    },
    walletRpc: async (address) => {
      if (!isValidSolanaAddress(address)) {
        throw new Error("Enter a valid Solana address.");
      }
      try {
        return await inspectWalletViaHeliusRpc(address, process.env, {
          authenticated: options.authenticated,
          request: options.request,
        });
      } catch (error) {
        if (error instanceof HeliusRateLimitError || error instanceof HeliusConfigError) {
          throw error;
        }
        throw new Error(
          "Unable to complete live Solana RPC check right now. Try again shortly.",
        );
      }
    },
  };
}

function isToolCallMessage(message: unknown): boolean {
  return (
    typeof message === "object" &&
    message !== null &&
    !Array.isArray(message) &&
    (message as { method?: unknown }).method === "tools/call"
  );
}

function isWalletRpcToolCall(message: unknown): boolean {
  if (!isToolCallMessage(message)) return false;
  const params = (message as { params?: unknown }).params;
  return (
    typeof params === "object" &&
    params !== null &&
    !Array.isArray(params) &&
    (params as { name?: unknown }).name === "wallet_rpc"
  );
}

function extractRequestId(message: unknown): string | number | null {
  if (typeof message !== "object" || message === null || Array.isArray(message)) return null;
  const id = (message as { id?: unknown }).id;
  if (typeof id === "string") return id;
  if (typeof id === "number" && Number.isFinite(id)) return id;
  return null;
}

export async function POST(request: Request) {
  const baseHeaders: Record<string, string> = { "Cache-Control": "no-store" };

  if (!isValidRequestOriginAndHost(request)) {
    return NextResponse.json(
      { jsonrpc: "2.0", id: null, error: { code: -32000, message: "Forbidden origin or host." } },
      { status: 403, headers: baseHeaders },
    );
  }

  const protocolHeader = request.headers.get("mcp-protocol-version");
  if (protocolHeader !== null) {
    const normalized = protocolHeader.trim();
    if (!SUPPORTED_PROTOCOL_VERSIONS.includes(normalized as (typeof SUPPORTED_PROTOCOL_VERSIONS)[number])) {
      return NextResponse.json(
        { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Unsupported MCP-Protocol-Version header." } },
        { status: 400, headers: baseHeaders },
      );
    }
  }

  let body: unknown;
  try {
    body = await readJsonBody(request, MAX_BODY_BYTES);
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) {
      return NextResponse.json(
        { jsonrpc: "2.0", id: null, error: { code: -32600, message: error.message } },
        { status: 413, headers: baseHeaders },
      );
    }
    return NextResponse.json(
      { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error." } },
      { status: 400, headers: baseHeaders },
    );
  }

  const headers: Record<string, string> = { ...baseHeaders };
  const apiKey = extractApiKey(request);
  const client = createServerMcpClient({ authenticated: Boolean(apiKey), request });
  const keystore = apiKey ? getBillingKeystore() : null;

  const meterCall = () => {
    if (!apiKey || !keystore) return null;
    const metered = keystore.authenticateAndMeterApiKey(apiKey);
    if (!metered.ok) return metered;
    headers["X-House-Tier"] = metered.tier;
    headers["X-House-Key-Prefix"] = metered.keyPrefix;
    headers["X-RateLimit-Limit"] = String(metered.rpmLimit);
    headers["X-RateLimit-Remaining"] = String(metered.remainingMinute);
    headers["X-Monthly-Quota"] = String(metered.monthlyQuota);
    headers["X-Monthly-Usage"] = String(metered.monthUsage);
    return metered;
  };

  if (Array.isArray(body)) {
    if (body.length === 0 || body.length > MAX_BATCH_REQUESTS) {
      return NextResponse.json(
        { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid JSON-RPC batch request." } },
        { status: 400, headers },
      );
    }
    if (!apiKey) {
      headers["X-House-Tier"] = "public-anonymous";
      const walletRpcCount = body.filter(isWalletRpcToolCall).length;
      if (walletRpcCount > MAX_ANON_BATCH_WALLET_RPC) {
        return NextResponse.json(
          {
            jsonrpc: "2.0",
            id: null,
            error: {
              code: -32000,
              message: `Anonymous batches allow at most ${MAX_ANON_BATCH_WALLET_RPC} wallet_rpc calls.`,
            },
          },
          { status: 429, headers },
        );
      }
    } else if (!body.some(isToolCallMessage)) {
      headers["X-House-Tier"] = "authenticated-discovery";
    }
    const responses = [];
    for (const item of body) {
      if (isToolCallMessage(item)) {
        const metered = meterCall();
        if (metered && !metered.ok) {
          if (extractRequestId(item) !== null) {
            responses.push({
              jsonrpc: "2.0",
              id: extractRequestId(item),
              error: {
                code: -32000,
                message: metered.message,
                data: { code: metered.code },
              },
            });
          }
          continue;
        }
      }
      const response = await handleMcpMessage(item, client);
      if (response !== null) responses.push(response);
    }
    if (responses.length === 0) {
      return new NextResponse(null, { status: 202, headers });
    }
    return NextResponse.json(responses, { status: 200, headers });
  }

  if (!apiKey) {
    headers["X-House-Tier"] = "public-anonymous";
  } else if (isToolCallMessage(body)) {
    const metered = meterCall();
    if (metered && !metered.ok) {
      return NextResponse.json(
        {
          jsonrpc: "2.0",
          id: extractRequestId(body),
          error: {
            code: -32000,
            message: metered.message,
            data: { code: metered.code },
          },
        },
        { status: metered.status, headers },
      );
    }
  } else {
    headers["X-House-Tier"] = "authenticated-discovery";
  }

  const response = await handleMcpMessage(body, client);
  if (response === null) {
    return new NextResponse(null, { status: 202, headers });
  }
  return NextResponse.json(response, { status: 200, headers });
}
