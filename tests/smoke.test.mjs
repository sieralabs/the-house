import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const snapshotSource = await readFile("src/data/snapshot.ts", "utf8");
const envExample = await readFile(".env.example", "utf8");

test("checked-in snapshot is explicitly fixture-first", () => {
  assert.match(snapshotSource, /source:\s*["']fixture["']/);
  assert.match(snapshotSource, /generatedAt:\s*["'][^"']+["']/);
});

test("CoinGecko key is not exposed as a public browser variable", () => {
  assert.match(envExample, /COINGECKO_API_KEY=/);
  assert.doesNotMatch(envExample, /NEXT_PUBLIC_COINGECKO_API_KEY/);
});
