import { describe, expect, it } from "vitest";
import { handleMcpMessage, toolDefinitions, type HouseMcpClient } from "../mcp/src/index";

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
});
