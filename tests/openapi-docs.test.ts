import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildOpenApiSpec } from "@/lib/openapi";
import { GET as getDocsJson } from "@/app/api/docs/json/route";
import { GET as getSwaggerHtml } from "@/app/api/docs/route";
import { DOCS_NAV_GROUPS } from "@/app/docs/DocsClient";
import { SDK_MCP_NAV_GROUPS } from "@/app/sdk-mcp/SdkMcpClient";

function discoverApiRoutes(dir: string, root: string): Array<{ apiPath: string; methods: string[] }> {
  const out: Array<{ apiPath: string; methods: string[] }> = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...discoverApiRoutes(full, root));
      continue;
    }
    if (entry.name !== "route.ts") continue;
    const rel = path.relative(root, dir).split(path.sep).join("/");
    const openApiPath =
      "/api/" + rel.replace(/\[([^\]]+)\]/g, "{$1}");
    const src = readFileSync(full, "utf8");
    const methods = ["GET", "POST", "PUT", "PATCH", "DELETE"].filter((m) =>
      new RegExp(`export\\s+(?:async\\s+)?function\\s+${m}\\b`).test(src),
    );
    out.push({ apiPath: openApiPath, methods });
  }
  return out.sort((a, b) => a.apiPath.localeCompare(b.apiPath));
}

describe("The House OpenAPI / Swagger & Docs completeness", () => {
  it("documents every actual API route and method with zero phantom paths", () => {
    const apiRoot = path.resolve(process.cwd(), "src/app/api");
    const routes = discoverApiRoutes(apiRoot, apiRoot);
    const spec = buildOpenApiSpec("https://the-house.sieralabs.com");

    expect(spec.openapi).toBe("3.0.3");
    const serialized = JSON.stringify(spec);
    expect(serialized).not.toContain('"type":"null"');
    const documentedPaths = Object.keys(spec.paths).sort();
    const discoveredPaths = routes.map((r) => r.apiPath).sort();

    expect(documentedPaths).toEqual(discoveredPaths);

    for (const route of routes) {
      const pathObj = spec.paths[route.apiPath];
      const docMethods = Object.keys(pathObj)
        .filter((k) => ["get", "post", "put", "patch", "delete"].includes(k))
        .map((k) => k.toUpperCase())
        .sort();
      expect(docMethods).toEqual([...route.methods].sort());

      for (const method of docMethods) {
        const op = pathObj[method.toLowerCase()] as { responses?: Record<string, unknown> };
        expect(op.responses).toBeDefined();
        expect(Object.keys(op.responses ?? {}).length).toBeGreaterThan(0);
      }
    }
  });

  it("serves valid OpenAPI JSON from GET /api/docs/json", async () => {
    const response = getDocsJson(new Request("https://the-house.sieralabs.com/api/docs/json"));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    const body = (await response.json()) as {
      openapi: string;
      info: { title: string };
      paths: Record<string, unknown>;
    };
    expect(body.openapi).toBe("3.0.3");
    expect(body.info.title).toBe("The House API");
    expect(body.paths["/api/watchlist"]).toBeDefined();
    expect(body.paths["/api/docs"]).toBeDefined();
    expect(body.paths["/api/docs/json"]).toBeDefined();
  });

  it("serves interactive Swagger UI HTML from GET /api/docs", async () => {
    const response = getSwaggerHtml();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    const html = await response.text();
    expect(html).toContain("SwaggerUIBundle");
    expect(html).toContain('url: "/api/docs/json"');
    expect(html).toContain("/docs");
  });

  it("keeps every DocsClient and SdkMcpClient sidebar anchor ID synced to a section", () => {
    const docsSrc = readFileSync(
      path.resolve(process.cwd(), "src/app/docs/DocsClient.tsx"),
      "utf8",
    );
    const docsSectionIds = new Set(
      Array.from(docsSrc.matchAll(/<section\b[^>]*\bid="([^"]+)"/g), (match) => match[1]),
    );
    const docsIds = DOCS_NAV_GROUPS.flatMap((g) => g.items.map((item) => item.id));
    expect(docsIds.length).toBeGreaterThanOrEqual(10);
    for (const id of docsIds) {
      expect(docsSectionIds.has(id)).toBe(true);
    }

    const sdkSrc = readFileSync(
      path.resolve(process.cwd(), "src/app/sdk-mcp/SdkMcpClient.tsx"),
      "utf8",
    );
    const sdkSectionIds = new Set(
      Array.from(sdkSrc.matchAll(/<section\b[^>]*\bid="([^"]+)"/g), (match) => match[1]),
    );
    const sdkIds = SDK_MCP_NAV_GROUPS.flatMap((g) => g.items.map((item) => item.id));
    expect(sdkIds.length).toBeGreaterThanOrEqual(5);
    for (const id of sdkIds) {
      expect(sdkSectionIds.has(id)).toBe(true);
    }
  });
});
