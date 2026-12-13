import Link from "next/link";
import { SiteNavbar, SiteFooter } from "@/components/SiteChrome";
import { ApiPlayground } from "@/components/ApiPlayground";
import { getSnapshot } from "@/lib/server/snapshot";
import { summarizeTopHoldersShare } from "@/lib/format";

export const dynamic = "force-dynamic";

export default function SdkMcpPage() {
  const snapshot = getSnapshot();
  const sourceText =
    snapshot.source === "fixture" ? "Fixture demo" : "CoinGecko snapshot";
  const usableOhlcv = snapshot.tokens.filter(
    (token) =>
      (token.ohlcv?.length ?? 0) === 1 ||
      (token.ohlcv ?? []).some((point) => point.close > 0),
  ).length;
  const topHolders = snapshot.tokens.filter(
    (token) => (token.topHolders?.length ?? 0) > 0,
  ).length;
  const houseSold = snapshot.tokens.filter(
    (token) => token.houseSoldPercent !== null && token.houseSoldPercent !== undefined,
  ).length;
  const holderShareCount = snapshot.tokens.filter(
    (token) => summarizeTopHoldersShare(token.topHolders) !== null,
  ).length;

  return (
    <>
      <SiteNavbar sourceText={sourceText} activePath="/sdk-mcp" />
      <main className="methodology-page">
        <Link className="back-link" href="/">
          ← Back to dashboard
        </Link>
        <p className="eyebrow">Public read API · SDK · MCP</p>
        <h1>Build on the same snapshot.</h1>
        <p className="methodology-lede">
          The public interfaces read the already published snapshot. They do not
          call CoinGecko at request time, do not sign wallet transactions, and do
          not fill unsupported fields. Interactive docs:{" "}
          <Link href="/docs">GitBook Handbook (/docs)</Link> ·{" "}
          <a href="/api/docs">Swagger UI (/api/docs)</a> ·{" "}
          <a href="/api/docs/json">OpenAPI JSON (/api/docs/json)</a>.
        </p>

        <section className="methodology-grid">
          <article>
            <h2>Read-only API</h2>
            <p>
              Every response carries <code>generatedAt</code>, <code>source</code>,{" "}
              <code>analysisWindow</code>, and <code>coverage</code>.
            </p>
            <ul>
              <li>
                <code>GET /api/watchlist</code> — qualified repeat-winner rows shown on
                the homepage.
              </li>
              <li>
                <code>GET /api/tokens?search=&amp;page=&amp;pageSize=</code> — token
                evidence with search and pagination.
              </li>
              <li>
                <code>GET /api/weekly</code> — weekly evidence report data and
                summarized coverage gaps.
              </li>
              <li>
                <code>GET /api/wallet/&lt;address&gt;</code> — wallet verdict and
                validated per-token evidence rows.
              </li>
            </ul>
          </article>

          <article>
            <h2>TypeScript SDK</h2>
            <p>
              Package: <code>@sieralabsthehouse/sdk</code>. The client defaults to{" "}
              <code className="sdk-url-nowrap">https://the-house.sieralabs.com</code>{" "}
              and exposes typed <code>watchlist()</code>, <code>tokens()</code>,{" "}
              <code>weekly()</code>, and <code>wallet(address)</code> methods.
            </p>
            <pre className="sdk-code-box">
              {`npm install @sieralabsthehouse/sdk\n\nimport { createHouseClient } from "@sieralabsthehouse/sdk";\nconst house = createHouseClient();\nconst { wallets } = await house.watchlist();`}
            </pre>
          </article>

          <article>
            <h2>MCP server</h2>
            <p>
              Package: <code>@sieralabsthehouse/mcp</code>. The stdio server answers{" "}
              <code>initialize</code> and <code>tools/list</code>, then exposes the
              same four read-only tools: <code>watchlist</code>, <code>tokens</code>,{" "}
              <code>weekly</code>, and <code>wallet</code>.
            </p>
            <pre className="sdk-code-box">
              {`npx @sieralabsthehouse/mcp\n# or inside repo:\nnpm run mcp:build && node mcp/dist/index.js`}
            </pre>
          </article>

          <article>
            <h2>Honest data boundaries</h2>
            <p>
              <code>winRatePercent</code> is always <code>null</code> because the
              current snapshot does not support a complete per-wallet outcome
              denominator.
            </p>
            <p>
              Snapshot provenance:{" "}
              <strong>
                {snapshot.source === "fixture" ? "fixture fallback" : "CoinGecko snapshot"}
              </strong>
              , generated <strong>{snapshot.generatedAt ?? "unknown"}</strong>,
              analysis window <strong>{snapshot.analysisWindow}</strong>.
              {snapshot.source === "fixture"
                ? " These figures are fixture coverage, not live production coverage."
                : ""}
            </p>
            <p>
              Current token evidence coverage: OHLCV{" "}
              <strong>
                {usableOhlcv}/{snapshot.tokens.length}
              </strong>
              , top-holder snapshots{" "}
              <strong>
                {topHolders}/{snapshot.tokens.length}
              </strong>
              , {houseSold > 0 || holderShareCount === 0 ? "House-sold" : "holder-share metrics"}{" "}
              <strong>
                {houseSold > 0 || holderShareCount === 0 ? houseSold : holderShareCount}/
                {snapshot.tokens.length}
              </strong>
              . Empty coverage remains unavailable and must not be inferred by API,
              SDK, or MCP clients.
            </p>
          </article>
        </section>

        <ApiPlayground
          sampleWallet={
            snapshot.wallets[0]?.address ??
            "92L7sDvAz99hBhB4UMHDoUFbQDpMwry5JmW5eVnRikDR"
          }
        />

        <SiteFooter sourceText={sourceText} analysisWindow={snapshot.analysisWindow} />
      </main>
    </>
  );
}
