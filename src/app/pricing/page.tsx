import Link from "next/link";
import { SiteNavbar, SiteFooter } from "@/components/SiteChrome";
import { PricingSection } from "@/components/PricingSection";
import { getSnapshot } from "@/lib/server/snapshot";

export const dynamic = "force-dynamic";

export default function PricingPage() {
  const snapshot = getSnapshot();
  const sourceText = snapshot.source === "fixture" ? "Fixture demo" : "CoinGecko snapshot";

  return (
    <>
      <SiteNavbar sourceText={sourceText} activePath="/pricing" />
      <main className="methodology-page pricing-page">
        <Link className="back-link" href="/">
          ← Back to workspace
        </Link>
        <p className="eyebrow">API Pricing</p>
        <h1>Evidence first. Execution never.</h1>
        <p className="methodology-lede">
          Public snapshot verification stays free on the web. Open the Developer Console
          to create self-serve Explorer / 14-day Pro Trial keys or upgrade on-chain with
          Mainnet SPL USDC.
        </p>

        <PricingSection />

        <section className="pricing-console-cta" aria-label="Developer Console shortcut">
          <div>
            <h2>Already have Phantom or Solflare ready?</h2>
            <p>
              Sign in read-only with Ed25519 SIWS in the dedicated Developer Console
              to generate your API key or verify a Mainnet USDC upgrade.
            </p>
          </div>
          <div className="wallet-actions">
            <Link className="ember-btn" href="/dashboard?plan=trial">
              Open API Keys Console →
            </Link>
            <Link className="secondary" href="/sdk-mcp">
              SDK &amp; MCP Playground
            </Link>
          </div>
        </section>

        <SiteFooter sourceText={sourceText} analysisWindow={snapshot.analysisWindow} />
      </main>
    </>
  );
}
