import { WalletVerdictCard } from "@/components/HouseUi";
import { getSnapshot } from "@/lib/server/snapshot";
import { walletVerdictFromSnapshot } from "@/lib/ui";
import Link from "next/link";

export default async function WalletPage({
  params,
}: {
  params: Promise<{ address: string }>;
}) {
  const { address } = await params;
  const snapshot = getSnapshot();
  const wallet = snapshot.wallets.find((item) => item.address === decodeURIComponent(address));

  return (
    <main className="verdict-page">
      <Link className="back-link" href="/">← Back to dashboard</Link>
      <WalletVerdictCard snapshot={walletVerdictFromSnapshot(wallet, snapshot.source)} />
    </main>
  );
}
