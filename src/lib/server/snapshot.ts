import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { snapshot as fixtureSnapshot } from "@/data/snapshot";
import { parseHouseSnapshot, type HouseSnapshot } from "@/lib/contracts";

export const DEFAULT_SNAPSHOT_PATH = "/var/lib/the-house/snapshots/latest.json";

export function getSnapshotPath(env: NodeJS.ProcessEnv = process.env): string {
  return resolve(/* turbopackIgnore: true */ env.SNAPSHOT_PATH?.trim() || DEFAULT_SNAPSHOT_PATH);
}

export function getSnapshot(env: NodeJS.ProcessEnv = process.env): HouseSnapshot {
  const path = getSnapshotPath(env);
  if (!existsSync(/* turbopackIgnore: true */ path)) return fixtureSnapshot;

  try {
    return parseHouseSnapshot(JSON.parse(readFileSync(/* turbopackIgnore: true */ path, "utf8")));
  } catch {
    return fixtureSnapshot;
  }
}
