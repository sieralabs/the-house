import Link from "next/link";

export interface HousePricingTier {
  id: string;
  name: string;
  price: string;
  cadence: string;
  rate: string;
  badge: string;
  featured: boolean;
  blurb: string;
  features: string[];
  ctaLabel: string;
  ctaHref: string;
}

export const HOUSE_PRICING_TIERS: readonly HousePricingTier[] = [
  {
    id: "explorer",
    name: "Explorer",
    price: "0 USDC",
    cadence: "forever",
    rate: "30 req/min · 10,000 / mo",
    badge: "Free Tier",
    featured: false,
    blurb: "Open snapshot verification for traders inspecting wallets and token concentration.",
    features: [
      "Public repeat-winner & overlap JSON",
      "Read-only /api/wallet/check & share cards",
      "On-demand Helius RPC wallet check",
      "TypeScript SDK & stdio MCP access",
    ],
    ctaLabel: "Test Live API →",
    ctaHref: "/sdk-mcp?plan=explorer",
  },
  {
    id: "trial",
    name: "Pro Trial",
    price: "0 USDC",
    cadence: "14 days",
    rate: "300 req/min · 50,000 calls",
    badge: "14-Day Trial",
    featured: false,
    blurb: "Full Pro throughput via Ed25519 Solana wallet auth before committing USDC.",
    features: [
      "Everything in Explorer",
      "Full 300 req/min burst ceiling",
      "Zero credit card or pre-deposit",
      "Seamless upgrade to 10 USDC pass",
    ],
    ctaLabel: "Try API Endpoints →",
    ctaHref: "/sdk-mcp?plan=trial",
  },
  {
    id: "pro",
    name: "Pro API",
    price: "10 USDC",
    cadence: "per month",
    rate: "300 req/min · 100,000 / mo",
    badge: "Recommended",
    featured: true,
    blurb: "Built for bots, wallets, and risk desks screening recurring exit wallets.",
    features: [
      "Dedicated API throughput & SLAs",
      "Batch wallet & overlap graph exports",
      "Mainnet SPL USDC pass proposal",
      "90-day snapshot archive access",
    ],
    ctaLabel: "View Pro Spec →",
    ctaHref: "/sdk-mcp?plan=pro",
  },
  {
    id: "institutional",
    name: "Institutional",
    price: "50 USDC",
    cadence: "per month",
    rate: "1,500 req/min · 2,000,000 / mo",
    badge: "Mainnet USDC",
    featured: false,
    blurb: "High-frequency intelligence for DEX frontends, aggregators, and compliance teams.",
    features: [
      "Everything in Pro API",
      "2,000,000 monthly snapshot lookups",
      "Multi-seat workspace & CSV feeds",
      "Priority integration review",
    ],
    ctaLabel: "Explore Institutional →",
    ctaHref: "/sdk-mcp?plan=institutional",
  },
] as const;

export function PricingSection({ compact = false }: { compact?: boolean }) {
  return (
    <section
      className={compact ? "pricing-landing compact" : "pricing-landing"}
      id="pricing"
      aria-labelledby="pricing-title"
    >
      <div className="pricing-hero-head">
        <span className="eyebrow">Open Console · Metered Research API</span>
        <div className="pricing-zero-callout" aria-hidden="true">
          $0
        </div>
        <h2 id="pricing-title">
          Free wallet verification. Metered scale when bots ship.
        </h2>
        <div className="pricing-proof-chips">
          <span>✓ Ed25519 SIWS read-only auth</span>
          <span>✓ Mainnet USDC API model</span>
          <span>✓ CoinGecko snapshot parity</span>
        </div>
      </div>

      <div className="pricing-tiers-grid">
        {HOUSE_PRICING_TIERS.map((tier) => (
          <article
            key={tier.id}
            className={`pricing-tier-card${tier.featured ? " featured" : ""}`}
          >
            <div>
              <div className="pricing-tier-top">
                <h3>{tier.name}</h3>
                <span className={`tier-pill${tier.featured ? " ember" : ""}`}>
                  {tier.badge}
                </span>
              </div>

              <div className="pricing-tier-amount">
                <strong>{tier.price}</strong>
                <span>/ {tier.cadence}</span>
              </div>

              <div className="pricing-tier-rate">{tier.rate}</div>
              <p className="pricing-tier-blurb">{tier.blurb}</p>

              <ul className="pricing-tier-list">
                {tier.features.map((feat) => (
                  <li key={feat}>{feat}</li>
                ))}
              </ul>
            </div>

            <Link
              href={tier.ctaHref}
              className={tier.featured ? "ember-btn pricing-cta" : "secondary pricing-cta"}
            >
              {tier.ctaLabel}
            </Link>
          </article>
        ))}
      </div>

      <p className="pricing-honesty-note">
        Public snapshot and read-only API endpoints are open today with zero billing
        wall. Paid 10 / 50 USDC passes represent proposed metered production tiers for
        high-frequency teams; no trade execution or copy-trading signals are offered.
      </p>
    </section>
  );
}
