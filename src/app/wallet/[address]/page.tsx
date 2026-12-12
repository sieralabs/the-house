import { WalletVerdictCard } from "@/components/HouseUi";
import { getSnapshot } from "@/lib/server/snapshot";
import { walletVerdictFromSnapshot } from "@/lib/ui";
import { isValidSolanaAddress } from "@/lib/wallet";
import { evaluateWalletEvidence } from "@/lib/server/wallet-verdict";
import { isWalletPnlStatisticalOutlier, positivePnlOutlierThreshold } from "@/lib/analytics";
import Link from "next/link";

export default async function WalletPage({
  params,
}: {
  params: Promise<{ address: string }>;
}) {
  const { address } = await params;
  const snapshot = getSnapshot();
  const decodedAddress = decodeURIComponent(address);
  const wallet = isValidSolanaAddress(decodedAddress) ? snapshot.wallets.find((item) => item.address === decodedAddress) : undefined;
  const outlierThreshold = positivePnlOutlierThreshold(snapshot.wallets);
  const unsupportedOutlier = wallet ? isWalletPnlStatisticalOutlier(wallet, outlierThreshold) : false;
  const evidence = !unsupportedOutlier && isValidSolanaAddress(decodedAddress) ? snapshot.walletEvidence.find((item) => item.address === decodedAddress) ?? null : null;
  const evaluated = evaluateWalletEvidence(evidence, snapshot.analysisWindow);
  const verdict = unsupportedOutlier ? { ...evaluated, reason: "This wallet is a statistical outlier in the beta provider data, so its evidence is withheld pending independent verification." } : evaluated;
  const walletForCard = wallet && unsupportedOutlier ? { ...wallet, realizedPnlUsd: null, winRatePercent: null } : wallet;

  return (
    <main className="verdict-page">
      <Link className="back-link" href="/">← Back to dashboard</Link>
      <WalletVerdictCard snapshot={{ ...walletVerdictFromSnapshot(walletForCard, snapshot.source), verdict: verdict.verdict, reason: verdict.reason, dataQualityNote: unsupportedOutlier ? "This wallet is a statistical outlier in the beta provider data, so its aggregate PnL is withheld pending independent verification." : null }} />
    </main>
  );
}
