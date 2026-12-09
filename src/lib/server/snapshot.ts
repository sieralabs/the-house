import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { snapshot as fixtureSnapshot } from "@/data/snapshot";
import type { HouseSnapshot } from "@/lib/contracts";

export const DEFAULT_SNAPSHOT_PATH = "/var/lib/the-house/snapshots/latest.json";

export function getSnapshotPath(env: NodeJS.ProcessEnv = process.env): string {
  return resolve(env.SNAPSHOT_PATH?.trim() || DEFAULT_SNAPSHOT_PATH);
}

function isHouseSnapshot(value: unknown): value is HouseSnapshot {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<HouseSnapshot>;
  return (
    candidate.schemaVersion === 1 &&
    (candidate.source === "fixture" || candidate.source === "coingecko") &&
    (typeof candidate.generatedAt === "string" || candidate.generatedAt === null) &&
    Array.isArray(candidate.wallets) &&
    Array.isArray(candidate.tokens)
  );
}

export function getSnapshot(env: NodeJS.ProcessEnv = process.env): HouseSnapshot {
  const path = getSnapshotPath(env);
  if (!existsSync(path)) return fixtureSnapshot;

  try {
    const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
    return isHouseSnapshot(parsed) ? parsed : fixtureSnapshot;
  } catch {
    return fixtureSnapshot;
  }
}
