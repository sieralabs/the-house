import { NextResponse } from "next/server";
import { getSnapshot } from "@/lib/server/snapshot";
import { publicApiError, publicWallet } from "@/lib/public-api";
import { isValidSolanaAddress } from "@/lib/wallet";
import { meteredJsonResponse } from "@/lib/server/billing/meter";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  let decodedAddress = address;
  try {
    decodedAddress = decodeURIComponent(address);
  } catch {
    decodedAddress = address;
  }
  const snapshot = getSnapshot();
  if (!isValidSolanaAddress(decodedAddress)) return NextResponse.json(publicApiError(snapshot, "Enter a valid Solana address."), { status: 400 });
  return meteredJsonResponse(request, publicWallet(snapshot, decodedAddress));
}
