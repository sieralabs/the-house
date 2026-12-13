import type { Metadata } from "next";
import { SiteNavbar, SiteFooter } from "@/components/SiteChrome";
import { PitchDeckClient } from "@/components/pitch/PitchDeckClient";
import { getSnapshot } from "@/lib/server/snapshot";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "The House — Pitch Deck",
  description:
    "Uniform 10-slide hackathon and investor pitch deck for The House: Solana N >= 3 repeat-winner screening, CoinGecko snapshot + Helius RPC verification, SDK/MCP, OpenAPI/Swagger, and Mainnet USDC billing.",
};

export default function PitchPage() {
  const snapshot = getSnapshot();
  const sourceText =
    snapshot.source === "fixture" ? "Fixture demo" : "CoinGecko snapshot";

  return (
    <>
      <SiteNavbar sourceText={sourceText} activePath="/pitch" />
      <main>
        <PitchDeckClient />
      </main>
      <SiteFooter
        sourceText={sourceText}
        analysisWindow={snapshot.analysisWindow}
      />
    </>
  );
}
