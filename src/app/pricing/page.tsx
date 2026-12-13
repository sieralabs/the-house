import Link from "next/link";
import { SiteNavbar, SiteFooter } from "@/components/SiteChrome";
import { PricingSection } from "@/components/PricingSection";
import { BillingConsole } from "@/components/BillingConsole";
import { ApiPlayground } from "@/components/ApiPlayground";
import { getSnapshot } from "@/lib/server/snapshot";

export const dynamic = "force-dynamic";

export default async function PricingPage({
  searchParams,
}: {
  searchParams?: Promise<{ plan?: string | string[] }>;
}) {
  const resolved = searchParams ? await searchParams : {};
  const rawPlan = Array.isArray(resolved.plan) ? resolved.plan[0] : resolved.plan;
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
          Public snapshot verification stays free on the web. Sign in with a Solana
          wallet below to mint metered Explorer / 14-day Pro Trial API keys or pay
          for 10 / 50 Mainnet USDC passes directly on-chain.
        </p>

        <PricingSection />

        <BillingConsole initialPlan={rawPlan} />

        <ApiPlayground sampleWallet={sampleWallet} />

        <SiteFooter sourceText={sourceText} analysisWindow={snapshot.analysisWindow} />
      </main>
    </>
  );
}
