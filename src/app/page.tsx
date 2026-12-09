import { Dashboard } from "@/components/HouseUi";
import { getSnapshot } from "@/lib/server/snapshot";

export const dynamic = "force-dynamic";

export default function Home() {
  const snapshot = getSnapshot();
  return <Dashboard snapshot={snapshot} />;
}
