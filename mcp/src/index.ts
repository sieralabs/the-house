#!/usr/bin/env node
import { realpathSync } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

export const MCP_SERVER_NAME = "@sieralabsthehouse/mcp";
export const MCP_SERVER_VERSION = "0.1.0";
export const DEFAULT_BASE_URL = "https://the-house.sieralabs.com";
export const SUPPORTED_PROTOCOL_VERSIONS = ["2025-06-18", "2024-11-05"] as const;
export const LATEST_PROTOCOL_VERSION = SUPPORTED_PROTOCOL_VERSIONS[0];

type JsonRpcId = string | number | null;

interface JsonRpcRequest {
  jsonrpc?: unknown;
  id?: JsonRpcId;
  method?: unknown;
  params?: unknown;
}

interface JsonRpcSuccess {
  jsonrpc: "2.0";
  id: JsonRpcId;
  result: unknown;
}

interface JsonRpcFailure {
  jsonrpc: "2.0";
  id: JsonRpcId;
  error: { code: number; message: string; data?: unknown };
}

type JsonRpcResponse = JsonRpcSuccess | JsonRpcFailure;

export interface HouseMcpClient {
  watchlist(): Promise<unknown>;
  tokens(query: { search?: string; page?: number; pageSize?: number }): Promise<unknown>;
  weekly(): Promise<unknown>;
  wallet(address: string): Promise<unknown>;
  walletRpc(address: string): Promise<unknown>;
}

function jsonResult(id: JsonRpcId, result: unknown): JsonRpcSuccess {
  return { jsonrpc: "2.0", id, result };
}

function jsonError(id: JsonRpcId, code: number, message: string, data?: unknown): JsonRpcFailure {
  return { jsonrpc: "2.0", id, error: { code, message, ...(data === undefined ? {} : { data }) } };
}

export const toolDefinitions = [
  {
    name: "watchlist",
    description: "Get The House repeat-winner watchlist from the current public snapshot.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "tokens",
    description: "Search and paginate token evidence rows from the current public snapshot.",
    inputSchema: {
      type: "object",
      properties: {
        search: { type: "string", description: "Optional case-insensitive token id, symbol, name, or mint search." },
        page: { type: "integer", minimum: 1, default: 1 },
        pageSize: { type: "integer", minimum: 1, maximum: 100, default: 25 },
      },
      additionalProperties: false,
    },
  },
  {
    name: "weekly",
    description: "Get the latest weekly evidence report, coverage summary, and explicit limitations.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "wallet",
    description: "Get read-only wallet verdict and validated per-token evidence rows for a Solana address.",
    inputSchema: {
      type: "object",
      properties: { address: { type: "string", minLength: 1, pattern: "\\S", description: "Canonical non-empty Solana wallet address." } },
      required: ["address"],
      additionalProperties: false,
    },
  },
  {
    name: "wallet_rpc",
    description: "Run an on-demand live Solana RPC inspection of closed swap round-trips and sampled closed win rate for a Solana address (5-minute server cache).",
    inputSchema: {
      type: "object",
      properties: { address: { type: "string", minLength: 1, pattern: "\\S", description: "Canonical non-empty Solana wallet address." } },
      required: ["address"],
      additionalProperties: false,
    },
  },
] as const;

function isAllowedKeyTransport(baseUrl: string): boolean {
  try {
    const parsed = new URL(baseUrl);
    if (parsed.protocol === "https:") return true;
    if (parsed.protocol !== "http:") return false;
    const host = parsed.hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
  } catch {
    return false;
  }
}

const DEFAULT_FETCH_TIMEOUT_MS = 15_000;
const WALLET_RPC_FETCH_TIMEOUT_MS = 40_000;

async function fetchJson(
  baseUrl: string,
  path: string,
  options: { method?: string; body?: string; apiKey?: string; timeoutMs?: number } = {},
): Promise<unknown> {
  const headers: Record<string, string> = { accept: "application/json" };
  let method = options.method ?? "GET";
  let body = options.body;
  const timeoutMs = options.timeoutMs ?? DEFAULT_FETCH_TIMEOUT_MS;
  if (body !== undefined) headers["content-type"] = "application/json";
  let targetUrl = `${baseUrl.replace(/\/+$/, "")}${path}`;
  let response: Response;

  if (options.apiKey) {
    if (!isAllowedKeyTransport(baseUrl)) {
      throw new Error("Refusing to send HOUSE_API_KEY over cleartext non-loopback HTTP URL.");
    }
    const configuredOrigin = new URL(baseUrl).origin;
    headers["x-api-key"] = options.apiKey;
    const signal = AbortSignal.timeout(timeoutMs);
    let hops = 0;
    while (true) {
      response = await fetch(targetUrl, {
        method,
        headers,
        body,
        redirect: "manual",
        signal,
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        await response.body?.cancel();
        if (!location) throw new Error(`Redirect (${response.status}) missing Location header.`);
        const nextUrl = new URL(location, targetUrl);
        if (nextUrl.origin !== configuredOrigin || !isAllowedKeyTransport(nextUrl.href)) {
          throw new Error("Refusing to forward HOUSE_API_KEY across origins or cleartext HTTP redirect.");
        }
        hops += 1;
        if (hops > 3) throw new Error("Too many redirects from The House API.");
        if (response.status === 303) {
          method = "GET";
          body = undefined;
          delete headers["content-type"];
        }
        targetUrl = nextUrl.href;
        continue;
      }
      break;
    }
  } else {
    response = await fetch(targetUrl, {
      method,
      headers,
      body,
      signal: AbortSignal.timeout(timeoutMs),
    });
  }
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch (error) {
    if (response.ok) throw error;
  }
  if (!response.ok) {
    const message = typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string" ? payload.error : `The House API request failed with status ${response.status}.`;
    throw new Error(message);
  }
  return payload;
}

export function createHouseApiClient(
  baseUrl = DEFAULT_BASE_URL,
  apiKey = process.env.HOUSE_API_KEY?.trim() || undefined,
): HouseMcpClient {
  return {
    watchlist: () => fetchJson(baseUrl, "/api/watchlist", { apiKey }),
    tokens: (query) => {
      const params = new URLSearchParams();
      if (query.search !== undefined) params.set("search", query.search);
      if (query.page !== undefined) params.set("page", String(query.page));
      if (query.pageSize !== undefined) params.set("pageSize", String(query.pageSize));
      const serialized = params.toString();
      return fetchJson(baseUrl, `/api/tokens${serialized ? `?${serialized}` : ""}`, { apiKey });
    },
    weekly: () => fetchJson(baseUrl, "/api/weekly", { apiKey }),
    wallet: (address) => fetchJson(baseUrl, `/api/wallet/${encodeURIComponent(address)}`, { apiKey }),
    walletRpc: (address) =>
      fetchJson(baseUrl, "/api/wallet/rpc", {
        method: "POST",
        body: JSON.stringify({ address }),
        apiKey,
        timeoutMs: WALLET_RPC_FETCH_TIMEOUT_MS,
      }),
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function objectParams(value: unknown): Record<string, unknown> {
  return isPlainObject(value) ? value : {};
}

class McpInvalidParamsError extends Error {}

function optionalInteger(params: Record<string, unknown>, key: string, minimum: number, maximum?: number): number | undefined {
  const value = params[key];
  if (value === undefined) return undefined;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < minimum || (maximum !== undefined && value > maximum)) {
    throw new McpInvalidParamsError(`${key} must be an integer${maximum === undefined ? ` of at least ${minimum}` : ` between ${minimum} and ${maximum}`}.`);
  }
  return value;
}

function toolTextResult(data: unknown) {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
}

function toolErrorResult(error: unknown) {
  return { content: [{ type: "text", text: error instanceof Error ? error.message : "Tool execution failed." }], isError: true };
}

class UnknownToolError extends McpInvalidParamsError {}

function validateArgumentKeys(name: string, args: Record<string, unknown>): void {
  const allowed: Record<string, readonly string[]> = {
    watchlist: [],
    tokens: ["search", "page", "pageSize"],
    weekly: [],
    wallet: ["address"],
    wallet_rpc: ["address"],
  };
  for (const key of Object.keys(args)) {
    if (!allowed[name].includes(key)) throw new McpInvalidParamsError(`Unknown argument for ${name}: ${key}.`);
  }
}

async function callTool(client: HouseMcpClient, params: unknown) {
  const input = objectParams(params);
  const name = input.name;
  if (typeof name !== "string") throw new McpInvalidParamsError("tools/call params.name must be a string.");
  if (!toolDefinitions.some((tool) => tool.name === name)) throw new UnknownToolError(`Unknown tool: ${name}`);

  let args: Record<string, unknown> = {};
  if (input.arguments !== undefined) {
    if (!isPlainObject(input.arguments)) throw new McpInvalidParamsError("tools/call params.arguments must be an object when supplied.");
    args = input.arguments;
  }
  validateArgumentKeys(name, args);

  if (name === "watchlist") return client.watchlist();
  if (name === "weekly") return client.weekly();
  if (name === "tokens") {
    const search = args.search;
    if (search !== undefined && typeof search !== "string") throw new McpInvalidParamsError("search must be a string.");
    return client.tokens({
      ...(search === undefined ? {} : { search }),
      page: optionalInteger(args, "page", 1),
      pageSize: optionalInteger(args, "pageSize", 1, 100),
    });
  }
  if (typeof args.address !== "string" || args.address.trim().length === 0) throw new McpInvalidParamsError("address must be a non-empty string.");
  const address = args.address.trim();
  if (name === "wallet_rpc") return client.walletRpc(address);
  return client.wallet(address);
}

export async function handleMcpMessage(message: unknown, client: HouseMcpClient): Promise<JsonRpcResponse | null> {
  if (!isPlainObject(message)) return jsonError(null, -32600, "Invalid JSON-RPC request.");
  const request = message as JsonRpcRequest;
  const validId = request.id === undefined || request.id === null || typeof request.id === "string" || (typeof request.id === "number" && Number.isFinite(request.id));
  if (!validId) return jsonError(null, -32600, "Invalid JSON-RPC request.");
  const id = request.id ?? null;
  if (request.jsonrpc !== "2.0" || typeof request.method !== "string") return jsonError(id, -32600, "Invalid JSON-RPC request.");
  const hasId = request.id !== undefined && request.id !== null;

  if (request.method === "initialize") {
    if (!hasId) return null;
    const params = objectParams(request.params);
    const requestedVersion = typeof params.protocolVersion === "string" && SUPPORTED_PROTOCOL_VERSIONS.includes(params.protocolVersion as (typeof SUPPORTED_PROTOCOL_VERSIONS)[number])
      ? params.protocolVersion
      : LATEST_PROTOCOL_VERSION;
    return jsonResult(id, {
      protocolVersion: requestedVersion,
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: MCP_SERVER_NAME, version: MCP_SERVER_VERSION },
    });
  }

  if (request.method === "notifications/initialized") return null;
  if (request.method === "ping") return hasId ? jsonResult(id, {}) : null;

  if (request.method === "tools/list") {
    return hasId ? jsonResult(id, { tools: toolDefinitions }) : null;
  }

  if (request.method === "tools/call") {
    if (!hasId) return null;
    try {
      return jsonResult(id, toolTextResult(await callTool(client, request.params)));
    } catch (error) {
      if (error instanceof McpInvalidParamsError) return jsonError(id, -32602, error.message);
      return jsonResult(id, toolErrorResult(error));
    }
  }

  return hasId ? jsonError(id, -32601, `Method not found: ${request.method}`) : null;
}

export function startStdioServer(client = createHouseApiClient(process.env.HOUSE_BASE_URL ?? DEFAULT_BASE_URL)): void {
  const lines = createInterface({ input: process.stdin, terminal: false });
  lines.on("line", (line) => {
    void (async () => {
      if (!line.trim()) return;
      let message: unknown;
      try {
        message = JSON.parse(line) as unknown;
      } catch {
        process.stdout.write(`${JSON.stringify(jsonError(null, -32700, "Parse error."))}\n`);
        return;
      }
      const response = await handleMcpMessage(message, client);
      if (response) process.stdout.write(`${JSON.stringify(response)}\n`);
    })().catch((error) => {
      console.error(error instanceof Error ? error.message : error);
    });
  });
}

export function isMainModule(moduleUrl = import.meta.url, argvPath = process.argv[1]): boolean {
  if (!argvPath) return false;
  try {
    return realpathSync(fileURLToPath(moduleUrl)) === realpathSync(resolve(argvPath));
  } catch {
    return false;
  }
}

if (isMainModule()) startStdioServer();
