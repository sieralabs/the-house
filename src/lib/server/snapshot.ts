import { snapshot } from "@/data/snapshot";
import type { HouseSnapshot } from "@/lib/contracts";

export function getSnapshot(): HouseSnapshot {
  return snapshot;
}
