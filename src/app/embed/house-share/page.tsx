import { getSnapshot } from "@/lib/server/snapshot";
import { topTraderProfitShare } from "@/lib/analytics";
import Link from "next/link";
export const dynamic = "force-dynamic";
export default function HouseShareEmbed() { const snapshot = getSnapshot(); const metric = topTraderProfitShare(snapshot); return <main className="embed-card"><p className="eyebrow">The House · share card</p><h1>{metric.value === null ? "Insufficient data" : metric.label}</h1><p>Top-trader share of positive realized profit in the covered snapshot.</p><dl><div><dt>Window</dt><dd>{snapshot.analysisWindow}</dd></div><div><dt>Wallets</dt><dd>{snapshot.wallets.length}</dd></div><div><dt>Source</dt><dd>{snapshot.source === "fixture" ? "Fixture demo" : "Snapshot"}</dd></div></dl><Link href="/methodology">Methodology and limits →</Link></main>; }
