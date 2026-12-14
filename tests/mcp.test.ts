import { mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { createHouseApiClient, handleMcpMessage, isMainModule, SUPPORTED_PROTOCOL_VERSIONS, toolDefinitions, type HouseMcpClient } from "../mcp/src/index";
import { POST as postMcp } from "@/app/api/mcp/route";
import { POST as postWalletRpc } from "@/app/api/wallet/rpc/route";
import { resetAnonymousRpcLimiterForTests } from "@/lib/server/helius-wallet";

const client: HouseMcpClient = {
  watchlist: async () => ({ wallets: [{ address: "wallet-a", winRatePercent: null }] }),
  tokens: async (query) => ({ query, tokens: [{ symbol: "GAS" }] }),
  weekly: async () => ({ repeatWinnerScreen: { winners: [] } }),
  wallet: async (address) => ({ address, evidence: { observations: [{ tokenId: "token-a" }] } }),
  walletRpc: async (address) => ({ ok: true, address, source: "solana-rpc", closedRoundTrips: 2 }),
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

  it("answers tools/list with the five public read tools", async () => {
    const response = await handleMcpMessage({ jsonrpc: "2.0", id: 2, method: "tools/list" }, client);
    expect(response).toMatchObject({ jsonrpc: "2.0", id: 2 });
    expect(toolDefinitions.map((tool) => tool.name)).toEqual(["watchlist", "tokens", "weekly", "wallet", "wallet_rpc"]);
  });

  it("calls wallet and wallet_rpc and returns real payload JSON as tool content", async () => {
    const response = await handleMcpMessage({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "wallet", arguments: { address: "wallet-a" } } }, client);
    expect(response).toMatchObject({ jsonrpc: "2.0", id: 3 });
    const result = response && "result" in response ? response.result as { content?: Array<{ text?: string }> } : {};
    expect(JSON.parse(result.content?.[0].text ?? "{}")).toMatchObject({ address: "wallet-a", evidence: { observations: [{ tokenId: "token-a" }] } });

    const rpcResponse = await handleMcpMessage({ jsonrpc: "2.0", id: 30, method: "tools/call", params: { name: "wallet_rpc", arguments: { address: "wallet-a" } } }, client);
    const rpcResult = rpcResponse && "result" in rpcResponse ? rpcResponse.result as { content?: Array<{ text?: string }> } : {};
    expect(JSON.parse(rpcResult.content?.[0].text ?? "{}")).toMatchObject({ ok: true, address: "wallet-a", source: "solana-rpc", closedRoundTrips: 2 });
  });

  it("returns protocol errors for invalid wallet parameters", async () => {
    const walletTool = toolDefinitions.find((tool) => tool.name === "wallet");
    expect(walletTool?.inputSchema.properties.address).toMatchObject({ minLength: 1, pattern: "\\S" });
    const response = await handleMcpMessage({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "wallet", arguments: { address: "" } } }, client);
    expect(response).toMatchObject({ jsonrpc: "2.0", id: 4, error: { code: -32602, message: "address must be a non-empty string." } });
    expect(response && "result" in response).toBe(false);
  });

  it("returns protocol errors for non-object and unknown supplied tool arguments", async () => {
    const arrayArgs = await handleMcpMessage({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "tokens", arguments: [] } }, client);
    expect(arrayArgs).toMatchObject({ jsonrpc: "2.0", id: 5, error: { code: -32602, message: "tools/call params.arguments must be an object when supplied." } });

    const unknownArgs = await handleMcpMessage({ jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "tokens", arguments: { unexpected: true } } }, client);
    expect(unknownArgs).toMatchObject({ jsonrpc: "2.0", id: 6, error: { code: -32602, message: "Unknown argument for tokens: unexpected." } });
  });

  it("returns invalid-request errors for primitive JSON-RPC messages", async () => {
    for (const message of [null, [], "watchlist", 2]) {
      const response = await handleMcpMessage(message, client);
      expect(response).toMatchObject({ jsonrpc: "2.0", id: null, error: { code: -32600 } });
    }
  });

  it("rejects non-string non-number request IDs without dispatch", async () => {
    const response = await handleMcpMessage({ jsonrpc: "2.0", id: true, method: "ping" }, client);
    expect(response).toMatchObject({ jsonrpc: "2.0", id: null, error: { code: -32600 } });
  });

  it("preserves valid zero and empty-string request IDs", async () => {
    for (const id of [0, ""]) {
      const response = await handleMcpMessage({ jsonrpc: "2.0", id, method: "ping" }, client);
      expect(response).toMatchObject({ jsonrpc: "2.0", id, result: {} });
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

describe("The House remote Streamable HTTP MCP route (/api/mcp)", () => {
  it("handles initialize, notifications/initialized (202), tools/list, and tools/call watchlist", async () => {
    const initRes = await postMcp(new Request("https://example.test/api/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } }),
    }));
    expect(initRes.status).toBe(200);
    expect(initRes.headers.get("x-house-tier")).toBe("public-anonymous");
    const initJson = (await initRes.json()) as { result?: { serverInfo?: { name?: string }; protocolVersion?: string } };
    expect(initJson.result?.serverInfo?.name).toBe("@sieralabsthehouse/mcp");
    expect(initJson.result?.protocolVersion).toBe("2025-06-18");

    const notifRes = await postMcp(new Request("https://example.test/api/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
    }));
    expect(notifRes.status).toBe(202);

    const listRes = await postMcp(new Request("https://example.test/api/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
    }));
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as { result?: { tools?: Array<{ name: string }> } };
    expect(listJson.result?.tools?.map((t) => t.name)).toEqual(["watchlist", "tokens", "weekly", "wallet", "wallet_rpc"]);

    const watchRes = await postMcp(new Request("https://example.test/api/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "watchlist", arguments: {} } }),
    }));
    expect(watchRes.status).toBe(200);
    const watchJson = (await watchRes.json()) as { result?: { content?: Array<{ text?: string }>; isError?: boolean } };
    expect(watchJson.result?.isError).not.toBe(true);
    const parsedWatch = JSON.parse(watchJson.result?.content?.[0].text ?? "{}") as { wallets?: unknown[]; qualification?: { minimumPositiveTokens?: number } };
    expect(Array.isArray(parsedWatch.wallets)).toBe(true);
    expect(parsedWatch.qualification?.minimumPositiveTokens).toBe(3);
  });

  it("rejects invalid Solana addresses cleanly as MCP tool errors and validates malformed JSON", async () => {
    const badWalletRes = await postMcp(new Request("https://example.test/api/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "wallet", arguments: { address: "not-a-wallet" } } }),
    }));
    expect(badWalletRes.status).toBe(200);
    const badWalletJson = (await badWalletRes.json()) as { result?: { isError?: boolean; content?: Array<{ text?: string }> } };
    expect(badWalletJson.result?.isError).toBe(true);
    expect(badWalletJson.result?.content?.[0].text).toContain("valid Solana address");

    const badJsonRes = await postMcp(new Request("https://example.test/api/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{bad",
    }));
    expect(badJsonRes.status).toBe(400);
    const badJsonBody = (await badJsonRes.json()) as { error?: { code?: number } };
    expect(badJsonBody.error?.code).toBe(-32700);
  });

  it("handles batched JSON-RPC requests and blocks cleartext HTTP key transmission", async () => {
    const batchRes = await postMcp(new Request("https://example.test/api/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify([
        { jsonrpc: "2.0", id: 10, method: "ping" },
        { jsonrpc: "2.0", id: 11, method: "tools/list" },
      ]),
    }));
    expect(batchRes.status).toBe(200);
    const batchJson = (await batchRes.json()) as Array<{ id: number; result?: unknown }>;
    expect(batchJson).toHaveLength(2);
    expect(batchJson[0].id).toBe(10);
    expect(batchJson[1].id).toBe(11);

    const cleartextRes = await handleMcpMessage(
      { jsonrpc: "2.0", id: 12, method: "tools/call", params: { name: "watchlist", arguments: {} } },
      createHouseApiClient("http://example.test", "th_live_secret_test"),
    );
    const cleartextResult = cleartextRes && "result" in cleartextRes ? cleartextRes.result as { isError?: boolean; content?: Array<{ text?: string }> } : {};
    expect(cleartextResult.isError).toBe(true);
    expect(cleartextResult.content?.[0].text).toContain("non-loopback HTTP");

    const originalFetch = globalThis.fetch;
    Object.defineProperty(globalThis, "fetch", {
      configurable: true,
      value: async () => new Response(null, { status: 302, headers: { location: "http://evil.test/steal" } }),
    });
    try {
      const redirectRes = await handleMcpMessage(
        { jsonrpc: "2.0", id: 13, method: "tools/call", params: { name: "watchlist", arguments: {} } },
        createHouseApiClient("https://example.test", "th_live_secret_test"),
      );
      const redirectResult = redirectRes && "result" in redirectRes ? redirectRes.result as { isError?: boolean; content?: Array<{ text?: string }> } : {};
      expect(redirectResult.isError).toBe(true);
      expect(redirectResult.content?.[0].text).toContain("across origins");
    } finally {
      Object.defineProperty(globalThis, "fetch", { configurable: true, value: originalFetch });
    }
  });

  it("enforces Origin/Host checks, MCP-Protocol-Version header checks, and anonymous wallet_rpc bounds", async () => {
    const badOriginRes = await postMcp(new Request("https://the-house.sieralabs.com/api/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", host: "the-house.sieralabs.com", origin: "https://evil.example" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" }),
    }));
    expect(badOriginRes.status).toBe(403);

    const crossOriginLocalRes = await postMcp(new Request("https://the-house.sieralabs.com/api/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", host: "the-house.sieralabs.com", origin: "http://localhost:3000" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" }),
    }));
    expect(crossOriginLocalRes.status).toBe(403);

    const badHostRes = await postMcp(new Request("https://the-house.sieralabs.com/api/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", host: "evil.example" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" }),
    }));
    expect(badHostRes.status).toBe(403);

    const sameOriginRes = await postMcp(new Request("https://the-house.sieralabs.com/api/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", host: "the-house.sieralabs.com", origin: "https://the-house.sieralabs.com" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" }),
    }));
    expect(sameOriginRes.status).toBe(200);

    const badVersionRes = await postMcp(new Request("https://the-house.sieralabs.com/api/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", "mcp-protocol-version": "bogus" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
    }));
    expect(badVersionRes.status).toBe(400);

    const validVersionRes = await postMcp(new Request("https://the-house.sieralabs.com/api/mcp", {
      method: "POST",
      headers: { "content-type": "application/json", "mcp-protocol-version": "2025-06-18" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/list" }),
    }));
    expect(validVersionRes.status).toBe(200);

    const overAnonBatchRes = await postMcp(new Request("https://the-house.sieralabs.com/api/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify([
        { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "wallet_rpc", arguments: { address: "11111111111111111111111111111111" } } },
        { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "wallet_rpc", arguments: { address: "11111111111111111111111111111111" } } },
        { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "wallet_rpc", arguments: { address: "11111111111111111111111111111111" } } },
      ]),
    }));
    expect(overAnonBatchRes.status).toBe(429);

    const originalHeliusKey = process.env.HELIUS_API_KEY;
    const originalFetch = globalThis.fetch;
    resetAnonymousRpcLimiterForTests();
    process.env.HELIUS_API_KEY = "test-helius-key";
    Object.defineProperty(globalThis, "fetch", {
      configurable: true,
      value: async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === "string" ? input : input.toString();
        if (url.includes("/v0/addresses/")) return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
        const rawBody = typeof init?.body === "string" ? init.body : "";
        const result = rawBody.includes('"getBalance"') ? { value: 1_000_000_000 } : { value: [] };
        return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result }), { status: 200, headers: { "content-type": "application/json" } });
      },
    });
    try {
      const addresses = [
        "11111111111111111111111111111111",
        "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
        "So11111111111111111111111111111111111111112",
        "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
        "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
        "SysvarRent111111111111111111111111111111111",
        "SysvarC1ock11111111111111111111111111111111",
      ];
      for (let i = 0; i < 6; i += 1) {
        const res = await postWalletRpc(new Request("https://the-house.sieralabs.com/api/wallet/rpc", {
          method: "POST",
          headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.42" },
          body: JSON.stringify({ address: addresses[i] }),
        }));
        expect(res.status).toBe(200);
      }
      const blockedRes = await postWalletRpc(new Request("https://the-house.sieralabs.com/api/wallet/rpc", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.42" },
        body: JSON.stringify({ address: addresses[6] }),
      }));
      expect(blockedRes.status).toBe(429);

      resetAnonymousRpcLimiterForTests();
      Object.defineProperty(globalThis, "fetch", {
        configurable: true,
        value: async () => new Response("not-json-body-leak", { status: 200, headers: { "content-type": "application/json" } }),
      });
      const sanitizedRes = await postMcp(new Request("https://the-house.sieralabs.com/api/mcp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 99, method: "tools/call", params: { name: "wallet_rpc", arguments: { address: "Vote111111111111111111111111111111111111111" } } }),
      }));
      const sanitizedJson = (await sanitizedRes.json()) as { result?: { isError?: boolean; content?: Array<{ text?: string }> } };
      expect(sanitizedJson.result?.isError).toBe(true);
      expect(sanitizedJson.result?.content?.[0].text).toBe("Unable to complete live Solana RPC check right now. Try again shortly.");
    } finally {
      resetAnonymousRpcLimiterForTests();
      Object.defineProperty(globalThis, "fetch", { configurable: true, value: originalFetch });
      if (originalHeliusKey === undefined) delete process.env.HELIUS_API_KEY;
      else process.env.HELIUS_API_KEY = originalHeliusKey;
    }
  });
});
