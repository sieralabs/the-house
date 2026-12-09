import { Dashboard } from "@/components/HouseUi";
import { WalletCheck } from "@/components/WalletCheck";
import { getSnapshot } from "@/lib/server/snapshot";

export const dynamic = "force-dynamic";

export default function Home() {
  const snapshot = getSnapshot();
  return (
    <>
      <Dashboard snapshot={snapshot} />
      <div className="wallet-check-shell">
        <WalletCheck />
      </div>
    </>
  );
}
