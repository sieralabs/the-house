import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import fixture from "@/fixtures/pipeline.json";
import { parseHouseSnapshot } from "@/lib/contracts";
import { getHealthResponse } from "@/lib/server/health";
import { walletVerdictFromSnapshot } from "@/lib/ui";
import { isValidSolanaAddress } from "@/lib/wallet";

const snapshotJob = join(process.cwd(), "scripts/snapshot-job.sh");
const validAddress = "7Yj2n3b4c5D6e7F8g9H1i2J3k4L5m6N7o8P9q";

function runSnapshotJob(directory: string, payload: string) {
  return execFileSync(snapshotJob, [], {
    env: {
      ...process.env,
      SNAPSHOT_DIR: directory,
      SNAPSHOT_LOCK_PATH: join(directory, "job.lock"),
      SNAPSHOT_JOB_COMMAND: `printf '%s' '${payload}' > "$SNAPSHOT_OUTPUT_PATH"`,
    },
    encoding: "utf8",
  });
}

describe("offline main flow and contracts", () => {
  it("loads the checked-in fixture and produces a data-bound wallet state", () => {
    const snapshot = parseHouseSnapshot(fixture);
    expect(snapshot.source).toBe("fixture");
    expect(snapshot.tokens[0]?.id).toBe("solana");
    expect(walletVerdictFromSnapshot(snapshot.wallets[0], snapshot.source)).toMatchObject({
      status: "ready",
      source: "fixture",
    });
  });

  it("rejects malformed upstream values instead of coercing them", () => {
    expect(() => parseHouseSnapshot({ ...fixture, wallets: [{ address: "x", rank: 0 }] })).toThrow(
      /rank/,
    );
    expect(() => parseHouseSnapshot({ ...fixture, tokens: [{ ...fixture.tokens[0], priceUsd: "100" }] })).toThrow(
      /priceUsd/,
    );
  });

  it("validates wallet input before lookup", () => {
    expect(isValidSolanaAddress(validAddress)).toBe(true);
    expect(isValidSolanaAddress("not-a-wallet")).toBe(false);
    expect(isValidSolanaAddress("0".repeat(44))).toBe(false);
    expect(isValidSolanaAddress("1".repeat(45))).toBe(false);
  });

  it("keeps health deterministic and network-free", () => {
    expect(getHealthResponse(parseHouseSnapshot(fixture))).toEqual({
      status: "ok",
      service: "the-house",
      snapshot: {
        available: true,
        generatedAt: "2026-01-01T00:00:00.000Z",
        source: "fixture",
      },
    });
  });
});

describe("snapshot publication safety", () => {
  it("publishes valid output atomically and retains a rollback copy", () => {
    const directory = mkdtempSync(join(tmpdir(), "the-house-qa-"));
    const previous = JSON.stringify({ ...fixture, generatedAt: "2026-01-01T00:00:00.000Z" });
    const next = JSON.stringify({ ...fixture, generatedAt: "2026-01-02T00:00:00.000Z" });
    writeFileSync(join(directory, "latest.json"), previous);

    runSnapshotJob(directory, next);

    expect(JSON.parse(readFileSync(join(directory, "latest.json"), "utf8")).generatedAt).toBe(
      "2026-01-02T00:00:00.000Z",
    );
    expect(JSON.parse(readFileSync(join(directory, "latest.json.previous"), "utf8")).generatedAt).toBe(
      "2026-01-01T00:00:00.000Z",
    );
  });

  it("rejects malformed output before replacing the published snapshot", () => {
    const directory = mkdtempSync(join(tmpdir(), "the-house-qa-"));
    const previous = JSON.stringify({ ...fixture, generatedAt: "2026-01-01T00:00:00.000Z" });
    writeFileSync(join(directory, "latest.json"), previous);

    expect(() => runSnapshotJob(directory, JSON.stringify({ ...fixture, wallets: "bad" }))).toThrow();
    expect(readFileSync(join(directory, "latest.json"), "utf8")).toBe(previous);
  });
});
