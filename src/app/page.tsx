import { Dashboard } from "@/components/HouseUi";
import { getSnapshot } from "@/lib/server/snapshot";
import { getTokenLogos } from "@/lib/server/token-logos";

export const dynamic = "force-dynamic";

export default function Home() {
  const snapshot = getSnapshot();
  const tokenLogos = getTokenLogos();
  return <Dashboard snapshot={snapshot} tokenLogos={tokenLogos} />;
}
