import { NextResponse } from "next/server";
import { getSnapshot } from "@/lib/server/snapshot";
import type { WalletCheckResponse } from "@/lib/contracts";
import { isValidSolanaAddress } from "@/lib/wallet";
import { evaluateWalletEvidence } from "@/lib/server/wallet-verdict";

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
  const { verdict, reason } = evaluateWalletEvidence(evidence, snapshot.analysisWindow);

  const response: WalletCheckResponse = {
    ok: true,
    verdict,
    evidence,
    snapshot: {
      generatedAt: snapshot.generatedAt,
      source: snapshot.source,
      analysisWindow: snapshot.analysisWindow,
    },
    reason,
  };

  return NextResponse.json(response, { headers: { "Cache-Control": "no-store" } });
}
