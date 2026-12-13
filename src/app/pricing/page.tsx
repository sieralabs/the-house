import Link from "next/link";
import { SiteNavbar, SiteFooter } from "@/components/SiteChrome";
import { getSnapshot } from "@/lib/server/snapshot";

export const dynamic = "force-dynamic";

const tiers = [
  {
    name: "Public dashboard",
    price: "$0",
    period: "free forever",
    description:
      "Latest public snapshot, repeat-winner workspace, overlap graph, token context, weekly report, and read-only wallet check.",
    cta: ["Open workspace", "/"],
    featured: false,
  },
  {
    name: "Pro watchlist",
    price: "$49",
    period: "per month, or $490 per year",
    description:
      "Proposed research workspace with deeper coverage, 90-day snapshot history, CSV exports, and saved wallet comparisons.",
    cta: ["Read methodology", "/methodology"],
    featured: true,
  },
  {
    name: "API / team",
    price: "Custom",
    period: "annual team agreement",
    description:
      "Custom coverage, seats, recurring evidence reports, and API/MCP access for research teams. No trade execution or copy-trading signals.",
    cta: ["View SDK & MCP", "/sdk-mcp"],
    featured: false,
  },
];

export default function PricingPage() {
  const snapshot = getSnapshot();
  const sourceText = snapshot.source === "fixture" ? "Fixture demo" : "CoinGecko snapshot";

  return (
    <>
      <SiteNavbar sourceText={sourceText} activePath="/pricing" />
      <main className="methodology-page pricing-page">
        <Link className="back-link" href="/">
          ← Back to dashboard
        </Link>
        <p className="eyebrow">Pricing</p>
        <h1>Evidence first. Execution never.</h1>
        <p className="methodology-lede">
          The public product proves the evidence model. Paid tiers are proposed
          research access tiers; they do not include trade execution, financial
          advice, or copy-trading signals.
        </p>

        <section className="pricing-grid" aria-label="Pricing tiers">
          {tiers.map((tier) => (
            <article
              className={`pricing-card${tier.featured ? " featured" : ""}`}
              key={tier.name}
            >
              <h2>{tier.name}</h2>
              <p className="pricing-price">{tier.price}</p>
              <p className="pricing-period">{tier.period}</p>
              <p>{tier.description}</p>
              <Link href={tier.cta[1]}>{tier.cta[0]} →</Link>
            </article>
          ))}
        </section>

        <SiteFooter sourceText={sourceText} analysisWindow={snapshot.analysisWindow} />
      </main>
    </>
  );
}
