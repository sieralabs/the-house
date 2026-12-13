import Link from "next/link";
import { SiteNavbar, SiteFooter } from "@/components/SiteChrome";
import { BillingConsole } from "@/components/BillingConsole";
import { ApiPlayground } from "@/components/ApiPlayground";
import { getSnapshot } from "@/lib/server/snapshot";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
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
      <SiteNavbar sourceText={sourceText} activePath="/dashboard" />
      <main className="methodology-page dashboard-console-page">
        <div className="dashboard-top-links">
          <Link className="back-link" href="/">
            ← Back to workspace
          </Link>
          <Link className="text-action" href="/pricing">
            Compare pricing tiers →
          </Link>
        </div>
        <p className="eyebrow">SIERA Labs · Ed25519 SIWS &amp; Mainnet USDC Billing</p>
        <h1>API Keys &amp; Metered Access</h1>
        <p className="methodology-lede">
          Authenticate passwordlessly with Solflare or Phantom to create self-serve{" "}
          <code>th_live_…</code> API keys, start your 14-day Pro Trial, monitor monthly
          quota usage, or settle Mainnet SPL USDC on-chain.
        </p>

        <BillingConsole initialPlan={rawPlan} />

        <ApiPlayground sampleWallet={sampleWallet} />

        <SiteFooter sourceText={sourceText} analysisWindow={snapshot.analysisWindow} />
      </main>
    </>
  );
}
