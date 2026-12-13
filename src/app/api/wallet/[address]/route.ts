import { NextResponse } from "next/server";
import { getSnapshot } from "@/lib/server/snapshot";
import { publicApiError, publicWallet } from "@/lib/public-api";
import { isValidSolanaAddress } from "@/lib/wallet";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  let decodedAddress = address;
  try {
    decodedAddress = decodeURIComponent(address);
  } catch {
    decodedAddress = address;
  }
  const snapshot = getSnapshot();
  if (!isValidSolanaAddress(decodedAddress)) return NextResponse.json(publicApiError(snapshot, "Enter a valid Solana address."), { status: 400 });
  return NextResponse.json(publicWallet(snapshot, decodedAddress), { headers: { "Cache-Control": "no-store" } });
}
