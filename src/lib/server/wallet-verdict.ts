import type { HouseSnapshot, WalletEvidence, WalletVerdict } from "@/lib/contracts";

export interface WalletVerdictResult {
  verdict: WalletVerdict;
  reason: string;
}

export function evaluateWalletEvidence(evidence: WalletEvidence | null, analysisWindow: string): WalletVerdictResult {
  if (!evidence || evidence.observations.length === 0) return { verdict: "insufficient-data", reason: `No wallet trade evidence is recorded for this address in the ${analysisWindow} snapshot.` };
  const comparable = evidence.observations.filter((item) => item.userPnlUsd !== null && item.repeatWinnerPnlUsd !== null);
  if (comparable.length === 0) return { verdict: "insufficient-data", reason: "The snapshot has no complete user-versus-House exit PnL observations for this address." };
  const lossTokenIds = new Set(comparable.filter((item) => item.userPnlUsd! < 0 && item.repeatWinnerPnlUsd! > 0).map((item) => item.tokenId));
  if (lossTokenIds.size >= 2) return { verdict: "qualified-exit-liquidity", reason: `Across ${lossTokenIds.size} distinct covered tokens in the ${analysisWindow} snapshot, the wallet recorded losses while House exits recorded positive realized PnL.` };
  return { verdict: "not-qualified", reason: `The ${analysisWindow} snapshot contains this wallet, but fewer than two covered comparisons show a wallet loss beside positive House exit PnL.` };
}

export function comparisonEvidenceForWallet(snapshot: HouseSnapshot, address: string): WalletEvidence | null {
  const evidence = snapshot.walletEvidence.find((item) => item.address === address) ?? null;
  if (!evidence) return null;
  const aggregatePnl = snapshot.walletEnrichment?.[address]?.pnlUsd;
  if (aggregatePnl === null || aggregatePnl === undefined) return evidence;
  return {
    ...evidence,
    observations: evidence.observations.map((observation) => ({
      ...observation,
      userPnlUsd: null,
      userExitedBeforeWinner: null,
    })),
  };
}
