import { NextResponse } from "next/server";
import { getSnapshot } from "@/lib/server/snapshot";
import type { WalletCheckResponse } from "@/lib/contracts";
import { isValidSolanaAddress } from "@/lib/wallet";

const MAX_BODY_BYTES = 512;

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Request body is too large." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body) || !isValidSolanaAddress((body as { address?: unknown }).address)) {
    return NextResponse.json({ error: "Enter a valid Solana address." }, { status: 400 });
  }

  const address = (body as { address: string }).address;
  const snapshot = getSnapshot();
  const evidence = snapshot.walletEvidence.find((item) => item.address === address) ?? null;
  const observations = evidence?.observations ?? [];
  const hasLosses = observations.some((item) => item.userPnlUsd !== null && item.userPnlUsd < 0);
  const hasWinnerEvidence = observations.some((item) => item.repeatWinnerPnlUsd !== null && item.repeatWinnerPnlUsd > 0);
  const verdict = evidence && observations.length >= 2 && hasLosses && hasWinnerEvidence
    ? "qualified-exit-liquidity"
    : evidence
      ? "not-qualified"
      : "insufficient-data";

  const response: WalletCheckResponse = {
    ok: true,
    verdict,
    evidence,
    snapshot: {
      generatedAt: snapshot.generatedAt,
      source: snapshot.source,
      analysisWindow: snapshot.analysisWindow,
    },
    reason: evidence
      ? verdict === "qualified-exit-liquidity"
        ? "The snapshot records losses across at least two covered tokens while the repeat winner recorded positive realized PnL."
        : "The snapshot contains this wallet, but it does not meet the evidence threshold for an exit-liquidity qualification."
      : "This snapshot has no wallet evidence for the address, so no verdict is issued.",
  };

  return NextResponse.json(response, { headers: { "Cache-Control": "no-store" } });
}
