import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import bundledLogos from "@/data/token-logos.json";
import { getSnapshotPath } from "@/lib/server/snapshot";

let cachedLogos: { key: string; data: Record<string, string> } | null = null;

function isValidLogoUrl(value: unknown): value is string {
  return typeof value === "string" && value.startsWith("https://");
}

function buildBundledLogoMap(): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const [mint, url] of Object.entries(bundledLogos)) {
    if (isValidLogoUrl(url)) merged[mint] = url;
  }
  return merged;
}

/**
 * Loads official CoinGecko/GeckoTerminal token logo URLs keyed by Solana mint,
 * merging any runtime sidecar map written alongside the live snapshot.
 */
export function getTokenLogos(env: NodeJS.ProcessEnv = process.env): Record<string, string> {
  const sidecarPath = join(dirname(getSnapshotPath(env)), "token-logos.json");
  if (!existsSync(/* turbopackIgnore: true */ sidecarPath)) {
    return buildBundledLogoMap();
  }

  try {
    const st = statSync(/* turbopackIgnore: true */ sidecarPath);
    const key = `${sidecarPath}:${st.ino}:${st.size}:${st.mtimeMs}:${st.ctimeMs}`;
    if (!process.env.VITEST && cachedLogos?.key === key) {
      return cachedLogos.data;
    }
    const merged = buildBundledLogoMap();
    const parsed = JSON.parse(readFileSync(/* turbopackIgnore: true */ sidecarPath, "utf8")) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      for (const [mint, url] of Object.entries(parsed)) {
        if (isValidLogoUrl(url)) merged[mint] = url;
      }
    }
    if (!process.env.VITEST) cachedLogos = { key, data: merged };
    return merged;
  } catch {
    return buildBundledLogoMap();
  }
}
