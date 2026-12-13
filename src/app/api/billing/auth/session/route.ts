import { NextResponse } from "next/server";
import { getBillingKeystore } from "@/lib/server/billing/keystore";
import { extractSessionToken } from "@/lib/server/billing/meter";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(request: Request) {
  const token = extractSessionToken(request);
  if (!token) {
    return NextResponse.json(
      { authenticated: false },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  const store = getBillingKeystore();
  const wallet = store.resolveSession(token);
  if (!wallet) {
    return NextResponse.json(
      { authenticated: false },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  return NextResponse.json(
    {
      authenticated: true,
      wallet,
      plan: store.getWalletPlan(wallet),
      keys: store.listKeys(wallet),
      intents: store.listIntents(wallet),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
