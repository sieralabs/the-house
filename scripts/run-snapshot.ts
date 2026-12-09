import { readFile, writeFile } from "node:fs/promises";
import { houseSnapshotFromRecords, buildUniverse } from "../src/lib/pipeline/index.ts";
import type { TokenSnapshot, WalletTokenRecord } from "../src/lib/contracts.ts";

const output = process.env.SNAPSHOT_OUTPUT_PATH;
if (!output) throw new Error("SNAPSHOT_OUTPUT_PATH is required");
const smallUniverse = /^(1|true|yes)$/i.test(process.env.HOUR_0_SMALL_UNIVERSE ?? "");
const inputPath = process.env.PIPELINE_INPUT_PATH;
let input: { records?: WalletTokenRecord[]; tokens?: TokenSnapshot[]; analysisWindow?: string } = {};
if (inputPath) input = JSON.parse(await readFile(inputPath, "utf8"));
if (process.env.PIPELINE_RECORDS_JSON) input.records = JSON.parse(process.env.PIPELINE_RECORDS_JSON) as WalletTokenRecord[];
if (process.env.PIPELINE_TOKENS_JSON) input.tokens = JSON.parse(process.env.PIPELINE_TOKENS_JSON) as TokenSnapshot[];
const seedTokens = input.tokens ?? [
  { id: "solana", symbol: "SOL", name: "Solana", priceUsd: null, priceChange24hPercent: null, marketCapUsd: null },
  { id: "jupiter-exchange-solana", symbol: "JUP", name: "Jupiter", priceUsd: null, priceChange24hPercent: null, marketCapUsd: null },
  { id: "bonk", symbol: "BONK", name: "Bonk", priceUsd: null, priceChange24hPercent: null, marketCapUsd: null },
  { id: "raydium", symbol: "RAY", name: "Raydium", priceUsd: null, priceChange24hPercent: null, marketCapUsd: null },
  { id: "render-token", symbol: "RENDER", name: "Render", priceUsd: null, priceChange24hPercent: null, marketCapUsd: null },
];
const universe = buildUniverse(seedTokens, { smallUniverse, smallUniverseLimit: 2 });
const tokens = seedTokens.filter((token) => universe.some((item) => item.id === token.id));
const snapshot = houseSnapshotFromRecords(input.records ?? [], tokens, input.analysisWindow ?? `${process.env.SNAPSHOT_WINDOW_START ?? "hour-0"} to ${process.env.SNAPSHOT_WINDOW_END ?? new Date().toISOString()}`, new Date().toISOString(), "coingecko");
await writeFile(output, `${JSON.stringify(snapshot, null, 2)}\n`, { mode: 0o644 });
