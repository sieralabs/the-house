import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { houseSnapshotFromRecords, buildUniverse } from "../src/lib/pipeline/index.ts";
import { getCoinGeckoConfig, type CoinGeckoConfig } from "../src/lib/server/coingecko.ts";
import {
  buildLiveSolanaSnapshot,
  collectSnapshotTokenLogos,
  DEFAULT_ANALYSIS_WINDOW,
  liveConfigWithBudget,
} from "../src/lib/server/live-snapshot.ts";
import type { SnapshotCoverage, TokenSnapshot, WalletTokenRecord } from "../src/lib/contracts.ts";

const output = process.env.SNAPSHOT_OUTPUT_PATH;
if (!output) throw new Error("SNAPSHOT_OUTPUT_PATH is required");
const smallUniverse = /^(1|true|yes)$/i.test(process.env.HOUR_0_SMALL_UNIVERSE ?? "");
const inputPath = process.env.PIPELINE_INPUT_PATH;
const recordsOverride = process.env.PIPELINE_RECORDS_JSON;
const hasOfflineOverride = Boolean(inputPath || recordsOverride || process.env.PIPELINE_TOKENS_JSON);
if (!hasOfflineOverride && !process.env.COINGECKO_API_KEY?.trim()) throw new Error("Configure COINGECKO_API_KEY for live refresh or provide an explicit offline pipeline input.");
let input: { records?: WalletTokenRecord[]; tokens?: TokenSnapshot[]; analysisWindow?: string } = {};
if (inputPath) input = JSON.parse(await readFile(inputPath, "utf8"));
if (recordsOverride) input.records = JSON.parse(recordsOverride) as WalletTokenRecord[];
if (process.env.PIPELINE_TOKENS_JSON) input.tokens = JSON.parse(process.env.PIPELINE_TOKENS_JSON) as TokenSnapshot[];

let records = input.records ?? [];
let tokens = input.tokens;
let liveTokens = false;
let coverage: SnapshotCoverage | undefined;
let walletEnrichment: Map<string, { pnlUsd: number | null; tradesAvailable: boolean }> | undefined;
let liveConfig: CoinGeckoConfig | undefined;
let liveTokenLogos: Record<string, string> = {};
if (!hasOfflineOverride && process.env.COINGECKO_API_KEY?.trim()) {
  liveConfig = liveConfigWithBudget(getCoinGeckoConfig());
  const live = await buildLiveSolanaSnapshot({ smallUniverse, universeLimit: Number(process.env.LIVE_UNIVERSE_LIMIT) || undefined, maxPages: Number(process.env.COINGECKO_MAX_PAGES) || undefined, enrichWallets: /^(1|true|yes)$/i.test(process.env.ENRICH_WALLETS ?? "1"), enrichTokens: /^(1|true|yes)$/i.test(process.env.ENRICH_TOKENS ?? "1") }, liveConfig);
  records = live.records;
  tokens = live.tokens;
  coverage = live.coverage;
  walletEnrichment = live.walletEnrichment;
  liveTokenLogos = live.tokenLogos;
  liveTokens = true;
  if (live.coverageGaps.length) process.stderr.write(`Snapshot coverage gaps: ${live.coverageGaps.join("; ")}\n`);
}
const seedTokens = tokens ?? [
  { id: "solana", symbol: "SOL", name: "Solana", priceUsd: null, priceChange24hPercent: null, marketCapUsd: null },
  { id: "jupiter-exchange-solana", symbol: "JUP", name: "Jupiter", priceUsd: null, priceChange24hPercent: null, marketCapUsd: null },
  { id: "bonk", symbol: "BONK", name: "Bonk", priceUsd: null, priceChange24hPercent: null, marketCapUsd: null },
  { id: "raydium", symbol: "RAY", name: "Raydium", priceUsd: null, priceChange24hPercent: null, marketCapUsd: null },
  { id: "render-token", symbol: "RENDER", name: "Render", priceUsd: null, priceChange24hPercent: null, marketCapUsd: null },
];
const universe = buildUniverse(seedTokens, liveTokens ? {} : { smallUniverse, smallUniverseLimit: 2 });
const selectedTokens = seedTokens.filter((token) => universe.some((item) => item.id === token.id));
if (liveTokens && records.length === 0) throw new Error("Live refresh returned no validated top-trader records; refusing to publish an empty snapshot.");
const snapshotWindow = input.analysisWindow ?? (liveTokens ? DEFAULT_ANALYSIS_WINDOW : `${process.env.SNAPSHOT_WINDOW_START ?? "hour-0"} to ${process.env.SNAPSHOT_WINDOW_END ?? new Date().toISOString()}`);
const snapshot = houseSnapshotFromRecords(records, selectedTokens, snapshotWindow, new Date().toISOString(), liveTokens ? "coingecko" : "fixture", coverage, walletEnrichment);
await writeFile(output, `${JSON.stringify(snapshot, null, 2)}\n`, { mode: 0o644 });

const logosOutput = process.env.SNAPSHOT_LOGOS_OUTPUT_PATH?.trim();
if (liveTokens && liveConfig && logosOutput) {
  try {
    const mergedSeed: Record<string, string> = {};
    const candidatePaths = Array.from(new Set([
      new URL("../src/data/token-logos.json", import.meta.url).pathname,
      join(dirname(output), "token-logos.json"),
      logosOutput,
    ]));
    for (const candidatePath of candidatePaths) {
      try {
        const existing = JSON.parse(await readFile(candidatePath, "utf8")) as unknown;
        if (existing && typeof existing === "object" && !Array.isArray(existing)) {
          for (const [mint, url] of Object.entries(existing)) {
            if (typeof url === "string" && url.startsWith("https://")) mergedSeed[mint] = url;
          }
        }
      } catch {
        // Ignore absent or unreadable prior logo caches.
      }
    }
    Object.assign(mergedSeed, liveTokenLogos);
    const resolvedLogos = await collectSnapshotTokenLogos(
      selectedTokens.map((token) => token.mint ?? "").filter(Boolean),
      mergedSeed,
      liveConfig,
    );
    const sorted = Object.fromEntries(
      Object.entries(resolvedLogos).sort(([a], [b]) => a.localeCompare(b)),
    );
    await writeFile(logosOutput, `${JSON.stringify(sorted, null, 2)}\n`, { mode: 0o644 });
  } catch {
    console.warn("Optional token logo cache update skipped.");
  }
}
