import { mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { createHouseApiClient, handleMcpMessage, isMainModule, SUPPORTED_PROTOCOL_VERSIONS, toolDefinitions, type HouseMcpClient } from "../mcp/src/index";

const client: HouseMcpClient = {
  watchlist: async () => ({ wallets: [{ address: "wallet-a", winRatePercent: null }] }),
  tokens: async (query) => ({ query, tokens: [{ symbol: "GAS" }] }),
  weekly: async () => ({ repeatWinnerScreen: { winners: [] } }),
  wallet: async (address) => ({ address, evidence: { observations: [{ tokenId: "token-a" }] } }),
};

describe("The House MCP server protocol", () => {
  it("answers initialize with server metadata and tool capability", async () => {
    const response = await handleMcpMessage({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } }, client);
    expect(response).toMatchObject({
      jsonrpc: "2.0",
      id: 1,
      result: {
        protocolVersion: "2025-06-18",
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "@sieralabsthehouse/mcp" },
      },
    });
  });

  it("answers tools/list with the four public read tools", async () => {
    const response = await handleMcpMessage({ jsonrpc: "2.0", id: 2, method: "tools/list" }, client);
    expect(response).toMatchObject({ jsonrpc: "2.0", id: 2 });
    expect(toolDefinitions.map((tool) => tool.name)).toEqual(["watchlist", "tokens", "weekly", "wallet"]);
  });

  it("calls wallet and returns real payload JSON as tool content", async () => {
    const response = await handleMcpMessage({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "wallet", arguments: { address: "wallet-a" } } }, client);
    expect(response).toMatchObject({ jsonrpc: "2.0", id: 3 });
    const result = response && "result" in response ? response.result as { content?: Array<{ text?: string }> } : {};
    expect(JSON.parse(result.content?.[0].text ?? "{}")).toMatchObject({ address: "wallet-a", evidence: { observations: [{ tokenId: "token-a" }] } });
  });

  it("returns tool errors instead of fabricating data", async () => {
    const response = await handleMcpMessage({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "wallet", arguments: { address: "" } } }, client);
    const result = response && "result" in response ? response.result as { isError?: boolean; content?: Array<{ text?: string }> } : {};
    expect(result.isError).toBe(true);
    expect(result.content?.[0].text).toContain("address must be a non-empty string");
  });

  it("rejects non-object and unknown supplied tool arguments", async () => {
    const arrayArgs = await handleMcpMessage({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "tokens", arguments: [] } }, client);
    const arrayResult = arrayArgs && "result" in arrayArgs ? arrayArgs.result as { isError?: boolean; content?: Array<{ text?: string }> } : {};
    expect(arrayResult.isError).toBe(true);
    expect(arrayResult.content?.[0].text).toContain("arguments must be an object");

    const unknownArgs = await handleMcpMessage({ jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "tokens", arguments: { unexpected: true } } }, client);
    const unknownResult = unknownArgs && "result" in unknownArgs ? unknownArgs.result as { isError?: boolean; content?: Array<{ text?: string }> } : {};
    expect(unknownResult.isError).toBe(true);
    expect(unknownResult.content?.[0].text).toContain("Unknown argument for tokens: unexpected");
  });

  it("returns invalid-request errors for primitive JSON-RPC messages", async () => {
    for (const message of [null, [], "watchlist", 2]) {
      const response = await handleMcpMessage(message, client);
      expect(response).toMatchObject({ jsonrpc: "2.0", id: null, error: { code: -32600 } });
    }
  });

  it("falls back to a supported protocol version for unsupported requests", async () => {
    expect(SUPPORTED_PROTOCOL_VERSIONS).not.toContain("2025-03-26");
    const response = await handleMcpMessage({ jsonrpc: "2.0", id: 7, method: "initialize", params: { protocolVersion: "unsupported" } }, client);
    expect(response).toMatchObject({ id: 7, result: { protocolVersion: "2025-06-18" } });
  });

  it("returns a protocol error for unknown tools", async () => {
    const response = await handleMcpMessage({ jsonrpc: "2.0", id: 9, method: "tools/call", params: { name: "missing", arguments: {} } }, client);
    expect(response).toMatchObject({ jsonrpc: "2.0", id: 9, error: { code: -32602, message: "Unknown tool: missing" } });
    expect(response && "result" in response).toBe(false);
  });

  it("returns a tool error when a successful API response has malformed JSON", async () => {
    const originalFetch = globalThis.fetch;
    Object.defineProperty(globalThis, "fetch", {
      configurable: true,
      value: async () => new Response("{", { status: 200, headers: { "content-type": "application/json" } }),
    });
    try {
      const response = await handleMcpMessage({ jsonrpc: "2.0", id: 8, method: "tools/call", params: { name: "watchlist", arguments: {} } }, createHouseApiClient("https://example.test"));
      const result = response && "result" in response ? response.result as { isError?: boolean; content?: Array<{ text?: string }> } : {};
      expect(result.isError).toBe(true);
      expect(result.content?.[0].text).not.toBe("null");
    } finally {
      Object.defineProperty(globalThis, "fetch", { configurable: true, value: originalFetch });
    }
  });

  it("recognizes execution through an npm bin symlink", () => {
    const target = resolve("mcp/src/index.ts");
    const directory = mkdtempSync(join(tmpdir(), "the-house-mcp-bin-"));
    const link = join(directory, "the-house-mcp");
    try {
      symlinkSync(target, link);
      expect(isMainModule(pathToFileURL(target).href, link)).toBe(true);
      expect(isMainModule(pathToFileURL(target).href, resolve("tests/mcp.test.ts"))).toBe(false);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
