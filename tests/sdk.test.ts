import { describe, expect, it } from "vitest";
import { DEFAULT_BASE_URL, HouseApiError, HouseClient } from "../sdk/src/index";

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json" } });
}

describe("HouseClient", () => {
  it("uses the live deployment as the default base URL", () => {
    expect(new HouseClient().baseUrl).toBe(DEFAULT_BASE_URL);
    expect(DEFAULT_BASE_URL).toBe("https://the-house.sieralabs.com");
  });

  it("builds typed token queries without a trailing base slash", async () => {
    const urls: string[] = [];
    const client = new HouseClient({
      baseUrl: "https://example.test/",
      fetch: (async (input: RequestInfo | URL) => {
        urls.push(String(input));
        return jsonResponse({ tokens: [], total: 0 });
      }) as typeof fetch,
    });
    await client.tokens({ search: "liquid gas", page: 2, pageSize: 25 });
    expect(urls).toEqual(["https://example.test/api/tokens?search=liquid+gas&page=2&pageSize=25"]);
  });

  it("encodes wallet addresses in path requests", async () => {
    const urls: string[] = [];
    const client = new HouseClient({
      baseUrl: "https://example.test",
      fetch: (async (input: RequestInfo | URL) => {
        urls.push(String(input));
        return jsonResponse({ ok: true });
      }) as typeof fetch,
    });
    await client.wallet("11111111111111111111111111111111");
    expect(urls).toEqual(["https://example.test/api/wallet/11111111111111111111111111111111"]);
  });

  it("rejects invalid client-side pagination before network use", async () => {
    const client = new HouseClient({ fetch: (async () => jsonResponse({})) as typeof fetch });
    await expect(client.tokens({ page: 0 })).rejects.toThrow("page must be a positive integer");
    await expect(client.tokens({ pageSize: 101 })).rejects.toThrow("pageSize must be an integer between 1 and 100");
  });

  it("surfaces API error payloads", async () => {
    const client = new HouseClient({
      baseUrl: "https://example.test",
      fetch: (async () => jsonResponse({ error: "Enter a valid Solana address." }, 400)) as typeof fetch,
    });
    await expect(client.weekly()).rejects.toMatchObject<Partial<HouseApiError>>({ name: "HouseApiError", status: 400, message: "Enter a valid Solana address." });
  });

  it("rejects malformed successful JSON instead of returning an invalid typed payload", async () => {
    const client = new HouseClient({
      baseUrl: "https://example.test",
      fetch: (async () => new Response("{", { status: 200, headers: { "content-type": "application/json" } })) as typeof fetch,
    });
    await expect(client.watchlist()).rejects.toThrow();
  });

  it("keeps non-JSON HTTP errors inside HouseApiError", async () => {
    const client = new HouseClient({
      baseUrl: "https://example.test",
      fetch: (async () => new Response("bad gateway", { status: 502 })) as typeof fetch,
    });
    await expect(client.watchlist()).rejects.toMatchObject<Partial<HouseApiError>>({ name: "HouseApiError", status: 502 });
  });

  it("does not invoke the default fetch with the client as its receiver", async () => {
    const originalFetch = globalThis.fetch;
    Object.defineProperty(globalThis, "fetch", {
      configurable: true,
      value: function replacementFetch() {
        if (this instanceof HouseClient) return Promise.reject(new TypeError("Illegal invocation"));
        return Promise.resolve(jsonResponse({ wallets: [] }));
      },
    });
    try {
      const client = new HouseClient({ baseUrl: "https://example.test" });
      await expect(client.watchlist()).resolves.toMatchObject({ wallets: [] });
    } finally {
      Object.defineProperty(globalThis, "fetch", { configurable: true, value: originalFetch });
    }
  });
});
