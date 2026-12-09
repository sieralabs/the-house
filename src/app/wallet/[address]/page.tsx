import { WalletVerdictCard } from "@/components/HouseUi";
import { getSnapshot } from "@/lib/server/snapshot";
import { walletVerdictFromSnapshot } from "@/lib/ui";
import { isValidSolanaAddress } from "@/lib/wallet";
import { evaluateWalletEvidence } from "@/lib/server/wallet-verdict";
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
  const evidence = isValidSolanaAddress(decodedAddress) ? snapshot.walletEvidence.find((item) => item.address === decodedAddress) ?? null : null;
  const verdict = evaluateWalletEvidence(evidence, snapshot.analysisWindow);

  return (
    <main className="verdict-page">
      <Link className="back-link" href="/">← Back to dashboard</Link>
      <WalletVerdictCard snapshot={{ ...walletVerdictFromSnapshot(wallet, snapshot.source), verdict: verdict.verdict, reason: verdict.reason }} />
    </main>
  );
}
