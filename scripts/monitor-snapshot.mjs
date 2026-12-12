#!/usr/bin/env node
import { readFile } from "node:fs/promises";

const snapshotPath = process.env.SNAPSHOT_PATH || "/var/lib/the-house/snapshots/latest.json";
const healthUrl = process.env.HOUSE_HEALTH_URL || "http://127.0.0.1:3011/api/health";
const maxAgeHours = Number(process.env.SNAPSHOT_MAX_AGE_HOURS || "26");

function fail(message) {
  console.error(`SNAPSHOT_MONITOR_FAIL: ${message}`);
  process.exitCode = 1;
}

let snapshot;
try {
  snapshot = JSON.parse(await readFile(snapshotPath, "utf8"));
} catch (error) {
  fail(`cannot read ${snapshotPath}: ${error instanceof Error ? error.message : "unknown error"}`);
}

if (!snapshot || typeof snapshot !== "object") {
  fail("snapshot is not an object");
} else {
  const generatedAt = typeof snapshot.generatedAt === "string" ? Date.parse(snapshot.generatedAt) : NaN;
  const ageHours = Number.isFinite(generatedAt) ? (Date.now() - generatedAt) / 3_600_000 : Infinity;
  const tokens = Array.isArray(snapshot.tokens) ? snapshot.tokens.length : 0;
  const wallets = Array.isArray(snapshot.wallets) ? snapshot.wallets.length : 0;
  const evidence = Array.isArray(snapshot.walletEvidence) ? snapshot.walletEvidence.length : 0;
  const coverage = snapshot.coverage && typeof snapshot.coverage === "object" ? snapshot.coverage : null;
  const gaps = coverage && Array.isArray(coverage.gaps) ? coverage.gaps : [];

  if (snapshot.schemaVersion !== 1 && snapshot.schemaVersion !== 2) fail(`unsupported schema version ${String(snapshot.schemaVersion)}`);
  if (snapshot.source !== "coingecko") fail(`unexpected source ${String(snapshot.source)}`);
  if (!Number.isFinite(generatedAt)) fail("generatedAt is missing or invalid");
  else if (ageHours < -0.1 || ageHours > maxAgeHours) fail(`snapshot age is ${ageHours.toFixed(1)} hours; limit is ${maxAgeHours} hours`);
  if (tokens < 1) fail("snapshot has no tokens");
  if (wallets < 1 || evidence < 1) fail("snapshot has no wallet evidence");
  if (!coverage || typeof coverage.validatedTokenCount !== "number") fail("coverage metadata is missing");
  if (gaps.length) console.warn(`SNAPSHOT_MONITOR_WARN: ${gaps.length} declared coverage gap(s); validated=${coverage.validatedTokenCount}/${coverage.targetUniverse}`);
  console.log(`SNAPSHOT_MONITOR_OK: generated=${snapshot.generatedAt} ageHours=${ageHours.toFixed(1)} tokens=${tokens} wallets=${wallets} evidence=${evidence} gaps=${gaps.length}`);
}

let healthError = "unknown error";
for (let attempt = 1; attempt <= 5; attempt += 1) {
  try {
    const response = await fetch(healthUrl, { signal: AbortSignal.timeout(2000), headers: { accept: "application/json" } });
    if (!response.ok) healthError = `HTTP ${response.status}`;
    else {
      const health = await response.json();
      if (health?.status !== "ok" || health?.snapshot?.available !== true) healthError = "endpoint did not report an available snapshot";
      else if (health.snapshot.source !== "coingecko") healthError = `endpoint reported non-live source ${String(health.snapshot.source)}`;
      else if (health.snapshot.generatedAt !== snapshot.generatedAt) healthError = "endpoint generation does not match the monitored snapshot";
      else {
        console.log(`SNAPSHOT_MONITOR_HEALTH_OK: ${healthUrl}`);
        healthError = "";
        break;
      }
    }
  } catch (error) {
    healthError = error instanceof Error ? error.message : "unknown error";
  }
  if (attempt < 5) await new Promise((resolve) => setTimeout(resolve, 1000));
}
if (healthError) fail(`health endpoint unavailable after retries: ${healthError}`);
