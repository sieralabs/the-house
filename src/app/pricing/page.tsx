import Link from "next/link";

export const dynamic = "force-dynamic";

const tiers = [
  {
    name: "Public dashboard",
    price: "$0",
    period: "free forever",
    description: "Latest public snapshot, repeat-winner evidence, token context, weekly report, and read-only wallet check.",
    cta: ["Open dashboard", "/"],
  },
  {
    name: "Pro watchlist",
    price: "$49",
    period: "per month, or $490 per year",
    description: "Proposed research workspace with deeper coverage, 90-day snapshot history, exports, and saved wallet comparisons.",
    cta: ["Read methodology", "/methodology"],
  },
  {
    name: "API / team",
    price: "Custom",
    period: "annual team agreement",
    description: "Custom coverage, seats, recurring evidence reports, and API access for research teams. No execution or copy-trading alerts.",
    cta: ["View source", "https://github.com/sieralabs/the-house"],
  },
];

export default function PricingPage() {
  return <main className="methodology-page pricing-page">
    <Link className="back-link" href="/">← Back to dashboard</Link>
    <p className="eyebrow">Pricing</p>
    <h1>Evidence first. Execution never.</h1>
    <p className="methodology-lede">The public product proves the evidence model. Paid tiers are proposed research access tiers; they do not include trade execution, financial advice, or copy-trading signals.</p>
    <section className="pricing-grid" aria-label="Pricing tiers">
      {tiers.map((tier) => <article className="pricing-card" key={tier.name}>
        <h2>{tier.name}</h2>
        <p className="pricing-price">{tier.price}</p>
        <p className="pricing-period">{tier.period}</p>
        <p>{tier.description}</p>
        {tier.cta[1].startsWith("http") ? <a href={tier.cta[1]} target="_blank" rel="noreferrer">{tier.cta[0]} →</a> : <Link href={tier.cta[1]}>{tier.cta[0]} →</Link>}
      </article>)}
    </section>
    <footer className="footer"><span>The House · transparent research pricing</span><a href="https://github.com/sieralabs/the-house" target="_blank" rel="noreferrer">GitHub repository</a><Link href="/">Return to The House</Link></footer>
  </main>;
}
