import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { snapshot as fixtureSnapshot } from "@/data/snapshot";
import { parseHouseSnapshot, type HouseSnapshot } from "@/lib/contracts";

export const DEFAULT_SNAPSHOT_PATH = "/var/lib/the-house/snapshots/latest.json";

let cachedSnapshot: {
  key: string;
  data: HouseSnapshot;
} | null = null;

export function getSnapshotPath(env: NodeJS.ProcessEnv = process.env): string {
  return resolve(/* turbopackIgnore: true */ env.SNAPSHOT_PATH?.trim() || DEFAULT_SNAPSHOT_PATH);
}

export function getSnapshot(env: NodeJS.ProcessEnv = process.env): HouseSnapshot {
  const path = getSnapshotPath(env);
  if (!existsSync(/* turbopackIgnore: true */ path)) return fixtureSnapshot;

  try {
    const st = statSync(/* turbopackIgnore: true */ path);
    const key = `${path}:${st.ino}:${st.size}:${st.mtimeMs}:${st.ctimeMs}`;
    if (!process.env.VITEST && cachedSnapshot?.key === key) {
      return cachedSnapshot.data;
    }
    const parsed = parseHouseSnapshot(JSON.parse(readFileSync(/* turbopackIgnore: true */ path, "utf8")));
    if (!process.env.VITEST) cachedSnapshot = { key, data: parsed };
    return parsed;
  } catch {
    return fixtureSnapshot;
  }
}
