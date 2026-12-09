import { Dashboard } from "@/components/HouseUi";
import { getSnapshot } from "@/lib/server/snapshot";

export const dynamic = "force-dynamic";

export default function Home() {
  return <Dashboard snapshot={getSnapshot()} />;
}
