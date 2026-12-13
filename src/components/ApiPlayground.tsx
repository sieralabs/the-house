"use client";

import { useRef, useState } from "react";

interface ApiResultState {
  status: number;
  ok: boolean;
  latencyMs: number;
  contentType: string;
  bodyText: string;
}

async function fetchSnapshotEndpoint(path: string): Promise<ApiResultState> {
  const startedAt = Date.now();
  const response = await fetch(path, { cache: "no-store" });
  const latencyMs = Math.max(1, Date.now() - startedAt);
  const contentType = response.headers.get("content-type") ?? "text/plain";
  const rawText = await response.text();
  let formatted = rawText;
  try {
    const parsed: unknown = JSON.parse(rawText);
    formatted = JSON.stringify(parsed, null, 2);
  } catch {
    formatted = rawText;
  }
  return {
    status: response.status,
    ok: response.ok,
    latencyMs,
    contentType,
    bodyText:
      formatted.length > 3600
        ? `${formatted.slice(0, 3600)}\n… (truncated preview — full response ${formatted.length.toLocaleString("en-US")} chars)`
        : formatted,
  };
}

function buildSdkSnippet(endpointPath: string): string {
  const [pathname, query = ""] = endpointPath.split("?");
  if (pathname === "/api/watchlist") {
    return `import { createHouseClient } from "@sieralabsthehouse/sdk";\nconst house = createHouseClient();\nconst data = await house.watchlist();`;
  }
  if (pathname === "/api/tokens") {
    const params = new URLSearchParams(query);
    const pageSize = Number(params.get("pageSize") ?? "");
    const arg = Number.isInteger(pageSize) && pageSize > 0 ? `{ pageSize: ${pageSize} }` : "";
    return `import { createHouseClient } from "@sieralabsthehouse/sdk";\nconst house = createHouseClient();\nconst data = await house.tokens(${arg});`;
  }
  if (pathname === "/api/weekly") {
    return `import { createHouseClient } from "@sieralabsthehouse/sdk";\nconst house = createHouseClient();\nconst data = await house.weekly();`;
  }
  if (pathname.startsWith("/api/wallet/")) {
    const rawAddr = pathname.slice("/api/wallet/".length) || "WALLET_ADDRESS";
    if (rawAddr && !["check", "rpc", "share", "sign-in"].includes(rawAddr)) {
      let decoded = rawAddr;
      try {
        decoded = decodeURIComponent(rawAddr);
      } catch {
        return `// Fix malformed URL encoding in wallet path before running SDK:\nconst res = await fetch("https://the-house.sieralabs.com${endpointPath}");`;
      }
      return `import { createHouseClient } from "@sieralabsthehouse/sdk";\nconst house = createHouseClient();\nconst data = await house.wallet(${JSON.stringify(decoded)});`;
    }
  }
  return `// ${pathname} has no dedicated SDK wrapper; call fetch() directly:\nconst res = await fetch("https://the-house.sieralabs.com${endpointPath}");\nconst data = await res.json();`;
}

export function ApiPlayground({ sampleWallet }: { sampleWallet: string }) {
  const presets = [
    { label: "/api/watchlist", path: "/api/watchlist" },
    { label: "/api/tokens?pageSize=4", path: "/api/tokens?pageSize=4" },
    { label: "/api/weekly", path: "/api/weekly" },
    { label: "/api/wallet/:addr", path: `/api/wallet/${sampleWallet}` },
    { label: "/api/health", path: "/api/health" },
  ];

  const [endpoint, setEndpoint] = useState("/api/watchlist");
  const [tab, setTab] = useState<"curl" | "sdk" | "mcp">("curl");
  const [running, setRunning] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);
  const [error, setError] = useState("");
  const [output, setOutput] = useState<ApiResultState | null>(null);
  const requestSeqRef = useRef(0);

  async function runRequest(targetPath?: string) {
    const requestId = ++requestSeqRef.current;
    const raw = (targetPath ?? endpoint).trim();
    if (!raw.startsWith("/api/")) {
      setRunning(false);
      setError("Endpoint path must begin with /api/ for same-origin inspection.");
      return;
    }
    setEndpoint(raw);
    setError("");
    setRunning(true);
    try {
      const next = await fetchSnapshotEndpoint(raw);
      if (requestId !== requestSeqRef.current) return;
      setOutput(next);
    } catch {
      if (requestId !== requestSeqRef.current) return;
      setError("Request failed while querying the live API route.");
    } finally {
      if (requestId === requestSeqRef.current) {
        setRunning(false);
      }
    }
  }

  const curlCommand = `curl -sS "https://the-house.sieralabs.com${endpoint}"`;
  const sdkSnippet = buildSdkSnippet(endpoint);
  const mcpSnippet = `npm run mcp:build && node mcp/dist/index.js\n# Calls tools: watchlist, tokens, weekly, wallet`;

  const activeSnippet =
    tab === "curl" ? curlCommand : tab === "sdk" ? sdkSnippet : mcpSnippet;

  return (
    <section
      className="api-playground-section"
      id="api-playground"
      aria-labelledby="api-playground-title"
    >
      <div className="api-pg-head">
        <div>
          <p className="eyebrow">Developer Interface · Live JSON Endpoints</p>
          <h2 id="api-playground-title">Interactive Snapshot API Playground</h2>
          <p className="api-pg-lede">
            Query the live production CoinGecko snapshot directly from your browser.
            Read-only responses stay bound to declared snapshot coverage with zero
            key leakage.
          </p>
        </div>

        <div className="api-pg-presets" role="group" aria-label="Preset endpoints">
          {presets.map((preset) => (
            <button
              key={preset.label}
              type="button"
              className={`api-preset-btn${endpoint === preset.path ? " active" : ""}`}
              onClick={() => {
                setEndpoint(preset.path);
                void runRequest(preset.path);
              }}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="api-pg-console">
        <div className="api-pg-bar">
          <span className="api-method-badge">GET</span>
          <input
            type="text"
            value={endpoint}
            onChange={(e) => setEndpoint(e.target.value)}
            aria-label="API endpoint path"
            spellCheck={false}
          />
          <button
            type="button"
            className="ember-btn"
            disabled={running}
            onClick={() => void runRequest()}
          >
            {running ? "Running…" : "Run Request →"}
          </button>
        </div>

        <div className="api-pg-snippets">
          <div className="api-snippet-tabs">
            <button
              type="button"
              className={tab === "curl" ? "active" : undefined}
              onClick={() => setTab("curl")}
            >
              cURL
            </button>
            <button
              type="button"
              className={tab === "sdk" ? "active" : undefined}
              onClick={() => setTab("sdk")}
            >
              TypeScript SDK
            </button>
            <button
              type="button"
              className={tab === "mcp" ? "active" : undefined}
              onClick={() => setTab("mcp")}
            >
              Stdio MCP
            </button>
            <button
              type="button"
              className="api-copy-btn"
              onClick={() => {
                void navigator.clipboard?.writeText(activeSnippet);
                setCopiedCurl(true);
                window.setTimeout(() => setCopiedCurl(false), 1800);
              }}
            >
              {copiedCurl ? "Copied ✓" : "Copy snippet"}
            </button>
          </div>
          <pre className="api-snippet-code">{activeSnippet}</pre>
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        {output && (
          <div className="api-pg-response">
            <div className="api-res-meta">
              <span className={`api-status-pill ${output.ok ? "ok" : "err"}`}>
                HTTP {output.status}
              </span>
              <span>{output.latencyMs} ms</span>
              <span>{output.contentType}</span>
            </div>
            <pre className="api-res-pre">{output.bodyText}</pre>
          </div>
        )}
      </div>
    </section>
  );
}
