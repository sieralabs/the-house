import { NextResponse } from "next/server";
import { getSnapshot } from "@/lib/server/snapshot";
import type { WalletCheckResponse } from "@/lib/contracts";
import { isValidSolanaAddress } from "@/lib/wallet";
import { comparisonEvidenceForWallet, evaluateWalletEvidence } from "@/lib/server/wallet-verdict";
import { isSnapshotWalletPnlOutlier } from "@/lib/analytics";
import { qualifiedRepeatWinnerRank } from "@/lib/public-api";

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
  const unsupportedOutlier = isSnapshotWalletPnlOutlier(snapshot, address);
  const evidence = unsupportedOutlier ? null : comparisonEvidenceForWallet(snapshot, address);
  const evaluated = evaluateWalletEvidence(evidence, snapshot.analysisWindow);
  const verdict = evaluated.verdict;
  const reason = unsupportedOutlier ? "This wallet is a statistical outlier in the beta provider data, so its evidence is withheld pending independent verification." : evaluated.reason;

  const rawWallet = snapshot.wallets.find((item) => item.address === address);
  const rankInfo = qualifiedRepeatWinnerRank(snapshot, address);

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
    summary: rawWallet
      ? {
          watchlistRank: unsupportedOutlier ? null : rankInfo.watchlistRank,
          snapshotRank: rawWallet.rank,
          totalWallets: rankInfo.totalWallets,
          realizedPnlUsd: unsupportedOutlier ? null : rawWallet.realizedPnlUsd,
          tokenCount: rawWallet.tokenCount,
        }
      : null,
  };

  return NextResponse.json(response, { headers: { "Cache-Control": "no-store" } });
}
