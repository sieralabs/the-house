import Link from "next/link";
import { SiteNavbar, SiteFooter } from "@/components/SiteChrome";
import { PricingSection } from "@/components/PricingSection";
import { ApiPlayground } from "@/components/ApiPlayground";
import { getSnapshot } from "@/lib/server/snapshot";

export const dynamic = "force-dynamic";

export default function PricingPage() {
  const snapshot = getSnapshot();
  const sourceText = snapshot.source === "fixture" ? "Fixture demo" : "CoinGecko snapshot";
  const sampleWallet =
    snapshot.wallets[0]?.address ?? "92L7sDvAz99hBhB4UMHDoUFbQDpMwry5JmW5eVnRikDR";

  return (
    <>
      <SiteNavbar sourceText={sourceText} activePath="/pricing" />
      <main className="methodology-page pricing-page">
        <Link className="back-link" href="/">
          ← Back to dashboard
        </Link>
        <p className="eyebrow">API Pricing</p>
        <h1>Evidence first. Execution never.</h1>
        <p className="methodology-lede">
          Public snapshot verification stays free on the web. Paid Mainnet USDC
          tiers scale read throughput for agents, bots, and trading desks — never
          selling financial advice or copy-trading signals.
        </p>

        <PricingSection />

        <ApiPlayground sampleWallet={sampleWallet} />

        <SiteFooter sourceText={sourceText} analysisWindow={snapshot.analysisWindow} />
      </main>
    </>
  );
}
