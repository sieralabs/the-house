import { NextResponse } from "next/server";
import {
  API_TIERS,
  getTreasuryAddress,
  USDC_MINT_MAINNET,
} from "@/lib/server/billing/constants";
import { getBillingKeystore } from "@/lib/server/billing/keystore";
import { deriveTreasuryUsdcAta } from "@/lib/server/billing/usdc-verify";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET() {
  const treasury = getTreasuryAddress();
  return NextResponse.json(
    {
      ok: true,
      treasury,
      treasuryUsdcAta: deriveTreasuryUsdcAta(treasury, USDC_MINT_MAINNET),
      usdcMint: USDC_MINT_MAINNET,
      tiers: Object.values(API_TIERS),
      stats: getBillingKeystore().getPublicStats(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
