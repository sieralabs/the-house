#!/usr/bin/env node
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

export const MCP_SERVER_NAME = "@sieralabsthehouse/mcp";
export const MCP_SERVER_VERSION = "0.1.0";
export const DEFAULT_BASE_URL = "https://the-house.sieralabs.com";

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
      properties: { address: { type: "string", description: "Canonical Solana wallet address." } },
      required: ["address"],
      additionalProperties: false,
    },
  },
] as const;

async function fetchJson(baseUrl: string, path: string): Promise<unknown> {
  const response = await fetch(`${baseUrl.replace(/\/+$/, "")}${path}`, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(10_000),
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string" ? payload.error : `The House API request failed with status ${response.status}.`;
    throw new Error(message);
  }
  return payload;
}

export function createHouseApiClient(baseUrl = DEFAULT_BASE_URL): HouseMcpClient {
  return {
    watchlist: () => fetchJson(baseUrl, "/api/watchlist"),
    tokens: (query) => {
      const params = new URLSearchParams();
      if (query.search !== undefined) params.set("search", query.search);
      if (query.page !== undefined) params.set("page", String(query.page));
      if (query.pageSize !== undefined) params.set("pageSize", String(query.pageSize));
      const serialized = params.toString();
      return fetchJson(baseUrl, `/api/tokens${serialized ? `?${serialized}` : ""}`);
    },
    weekly: () => fetchJson(baseUrl, "/api/weekly"),
    wallet: (address) => fetchJson(baseUrl, `/api/wallet/${encodeURIComponent(address)}`),
  };
}

function objectParams(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function optionalInteger(params: Record<string, unknown>, key: string, minimum: number, maximum?: number): number | undefined {
  const value = params[key];
  if (value === undefined) return undefined;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < minimum || (maximum !== undefined && value > maximum)) {
    throw new Error(`${key} must be an integer${maximum === undefined ? ` of at least ${minimum}` : ` between ${minimum} and ${maximum}`}.`);
  }
  return value;
}

function toolTextResult(data: unknown) {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
}

function toolErrorResult(error: unknown) {
  return { content: [{ type: "text", text: error instanceof Error ? error.message : "Tool execution failed." }], isError: true };
}

async function callTool(client: HouseMcpClient, params: unknown) {
  const input = objectParams(params);
  const name = input.name;
  if (typeof name !== "string") throw new Error("tools/call params.name must be a string.");
  const args = objectParams(input.arguments);
  if (name === "watchlist") return client.watchlist();
  if (name === "weekly") return client.weekly();
  if (name === "tokens") {
    const search = args.search;
    if (search !== undefined && typeof search !== "string") throw new Error("search must be a string.");
    return client.tokens({
      ...(search === undefined ? {} : { search }),
      page: optionalInteger(args, "page", 1),
      pageSize: optionalInteger(args, "pageSize", 1, 100),
    });
  }
  if (name === "wallet") {
    if (typeof args.address !== "string" || args.address.trim().length === 0) throw new Error("address must be a non-empty string.");
    return client.wallet(args.address);
  }
  throw new Error(`Unknown tool: ${name}`);
}

export async function handleMcpMessage(message: JsonRpcRequest, client: HouseMcpClient): Promise<JsonRpcResponse | null> {
  const id = message.id ?? null;
  if (message.jsonrpc !== "2.0" || typeof message.method !== "string") return jsonError(id, -32600, "Invalid JSON-RPC request.");
  const hasId = message.id !== undefined && message.id !== null;

  if (message.method === "initialize") {
    if (!hasId) return null;
    const params = objectParams(message.params);
    const requestedVersion = typeof params.protocolVersion === "string" ? params.protocolVersion : "2025-06-18";
    return jsonResult(id, {
      protocolVersion: requestedVersion,
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: MCP_SERVER_NAME, version: MCP_SERVER_VERSION },
    });
  }

  if (message.method === "notifications/initialized") return null;
  if (message.method === "ping") return hasId ? jsonResult(id, {}) : null;

  if (message.method === "tools/list") {
    return hasId ? jsonResult(id, { tools: toolDefinitions }) : null;
  }

  if (message.method === "tools/call") {
    if (!hasId) return null;
    try {
      return jsonResult(id, toolTextResult(await callTool(client, message.params)));
    } catch (error) {
      return jsonResult(id, toolErrorResult(error));
    }
  }

  return hasId ? jsonError(id, -32601, `Method not found: ${message.method}`) : null;
}

export function startStdioServer(client = createHouseApiClient(process.env.HOUSE_BASE_URL ?? DEFAULT_BASE_URL)): void {
  const lines = createInterface({ input: process.stdin, terminal: false });
  lines.on("line", (line) => {
    void (async () => {
      if (!line.trim()) return;
      let message: JsonRpcRequest;
      try {
        message = JSON.parse(line) as JsonRpcRequest;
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

const isMain = process.argv[1] ? fileURLToPath(import.meta.url) === resolve(process.argv[1]) : false;
if (isMain) startStdioServer();
