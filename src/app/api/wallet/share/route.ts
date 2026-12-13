import { NextResponse } from "next/server";
import { getSnapshot } from "@/lib/server/snapshot";
import { comparisonEvidenceForWallet, evaluateWalletEvidence } from "@/lib/server/wallet-verdict";
import { isSnapshotWalletPnlOutlier } from "@/lib/analytics";
import { createShareResultPayload, isValidSolanaAddress } from "@/lib/wallet";

export async function GET(request: Request) {
  const address = new URL(request.url).searchParams.get("address");
  if (!isValidSolanaAddress(address)) return NextResponse.json({ error: "Enter a valid Solana address." }, { status: 400 });
  const snapshot = getSnapshot();
  const unsupportedOutlier = isSnapshotWalletPnlOutlier(snapshot, address);
  const evidence = unsupportedOutlier ? null : comparisonEvidenceForWallet(snapshot, address);
  const result = evaluateWalletEvidence(evidence, snapshot.analysisWindow);
  const payload = createShareResultPayload(address, result.verdict, snapshot.analysisWindow);
  if (unsupportedOutlier) payload.text = `${payload.text} Evidence withheld pending independent verification.`;
  return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
}
