import { getSnapshot } from "@/lib/server/snapshot";

export default function Home() {
  const data = getSnapshot();

  return (
    <main className="shell">
      <header className="hero">
        <p className="eyebrow">Solana wallet intelligence</p>
        <h1>The House</h1>
        <p className="lede">
          A cross-token study of repeat-winner wallets and the liquidity paths
          around them.
        </p>
      </header>

      <section className="status-card" aria-labelledby="snapshot-heading">
        <div>
          <p className="eyebrow">Snapshot status</p>
          <h2 id="snapshot-heading">
            {data.generatedAt ? "Snapshot available" : "Snapshot not loaded"}
          </h2>
          <p>
            {data.generatedAt
              ? `Generated ${data.generatedAt}`
              : "The checked-in fixture is intentionally empty until the data pipeline is connected."}
          </p>
        </div>
        <dl className="metrics">
          <div>
            <dt>Wallets</dt>
            <dd>{data.wallets.length}</dd>
          </div>
          <div>
            <dt>Tokens</dt>
            <dd>{data.tokens.length}</dd>
          </div>
          <div>
            <dt>Source</dt>
            <dd>{data.source}</dd>
          </div>
        </dl>
      </section>
    </main>
  );
}
