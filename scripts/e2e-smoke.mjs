import { spawn } from "node:child_process";

const port = 3211;
const base = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], { stdio: ["ignore", "pipe", "pipe"] });
let logs = "";
child.stdout.on("data", (chunk) => { logs += chunk.toString(); });
child.stderr.on("data", (chunk) => { logs += chunk.toString(); });

try {
  let ready = false;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try { const response = await fetch(`${base}/api/health`); if (response.ok) { ready = true; break; } } catch {}
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  if (!ready) throw new Error(`production server did not become ready\n${logs}`);
  const checks = ["/", "/weekly", "/methodology", "/docs", "/sdk-mcp", "/pitch", "/pricing", "/dashboard", "/api/docs", "/api/docs/json", "/api/health"];
  for (const path of checks) {
    const response = await fetch(`${base}${path}`);
    if (!response.ok) throw new Error(`${path} returned ${response.status}`);
    const body = await response.text();
    if (body.length < 100) throw new Error(`${path} returned an unexpectedly small body`);
  }
  const wallet = await fetch(`${base}/api/wallet/check`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address: "not-a-wallet" }) });
  if (wallet.status !== 400) throw new Error(`/api/wallet/check invalid input returned ${wallet.status}`);
  const mcpRes = await fetch(`${base}/api/mcp`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) });
  if (mcpRes.status !== 200) throw new Error(`/api/mcp tools/list returned ${mcpRes.status}`);
  const mcpJson = await mcpRes.json();
  if (!Array.isArray(mcpJson?.result?.tools) || mcpJson.result.tools.length !== 5) throw new Error("/api/mcp did not list 5 tools");
  console.log(`E2E smoke passed: ${checks.join(", ")}, /api/mcp`);
} finally {
  child.kill("SIGTERM");
}
