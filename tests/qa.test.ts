import { execFileSync } from "node:child_process";
import { readFileSync as readTextFileSync } from "node:fs";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import fixture from "@/fixtures/pipeline.json";
import { snapshot as appSnapshot } from "@/data/snapshot";
import { parseHouseSnapshot } from "@/lib/contracts";
import { getHealthResponse } from "@/lib/server/health";
import { walletVerdictFromSnapshot } from "@/lib/ui";
import { isValidSolanaAddress } from "@/lib/wallet";
import { POST as walletCheck } from "@/app/api/wallet/check/route";
import { POST as walletSignIn } from "@/app/api/wallet/sign-in/route";

const snapshotJob = join(process.cwd(), "scripts/snapshot-job.sh");
const validAddress = "11111111111111111111111111111111";

function runSnapshotJob(directory: string, payload: string) {
  return execFileSync(snapshotJob, [], {
    env: {
      ...process.env,
      SNAPSHOT_DIR: directory,
      SNAPSHOT_LOCK_PATH: join(directory, "job.lock"),
      SNAPSHOT_JOB_COMMAND: `printf '%s' '${payload}' > "$SNAPSHOT_OUTPUT_PATH"`,
      SNAPSHOT_APP_DIR: process.cwd(),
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
      winRatePercent: 66.7,
    });
    expect(walletVerdictFromSnapshot(snapshot.wallets[0], "coingecko").winRatePercent).toBeNull();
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

  it("keeps dashboard metrics consistent with the fixture snapshot", async () => {
    const snapshot = parseHouseSnapshot(appSnapshot);
    const evidenceRows = snapshot.walletEvidence.reduce((sum, wallet) => sum + wallet.observations.length, 0);
    expect(snapshot.wallets).toHaveLength(1);
    expect(snapshot.tokens).toHaveLength(3);
    expect(evidenceRows).toBe(3);
    expect(new Set(snapshot.walletEvidence.flatMap((wallet) => wallet.observations.map((row) => row.tokenId)))).toEqual(
      new Set(snapshot.tokens.map((token) => token.id)),
    );
  });

  it("returns insufficient-data for an unknown valid wallet without fabricating evidence", async () => {
    const response = await walletCheck(new Request("http://localhost/api/wallet/check", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ address: "11111111111111111111111111111112" }),
    }));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      verdict: "insufficient-data",
      evidence: null,
      snapshot: { source: "fixture" },
    });
  });

  it("rejects invalid wallet input before any lookup", async () => {
    const response = await walletCheck(new Request("http://localhost/api/wallet/check", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ address: "not-a-wallet" }),
    }));
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Enter a valid Solana address." });
  });

  it("rejects oversized sign-in bodies with and without Content-Length", async () => {
    const oversized = JSON.stringify({ message: "x".repeat(5000) });
    const declared = await walletSignIn(new Request("http://localhost/api/wallet/sign-in", {
      method: "POST",
      headers: { "content-type": "application/json", "content-length": String(Buffer.byteLength(oversized)) },
      body: oversized,
    }));
    expect(declared.status).toBe(413);

    const unknownLength = await walletSignIn(new Request("http://localhost/api/wallet/sign-in", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode(oversized));
          controller.close();
        },
      }),
      duplex: "half",
    } as RequestInit & { duplex: "half" }));
    expect(unknownLength.status).toBe(413);
  });

  it("refuses an unconfigured live refresh instead of writing an empty snapshot", () => {
    const output = join(mkdtempSync(join(tmpdir(), "the-house-runner-")), "latest.json");
    try {
      execFileSync(process.execPath, ["--no-warnings", "--experimental-strip-types", join(process.cwd(), "scripts/run-snapshot.mts")], {
        env: { ...process.env, SNAPSHOT_OUTPUT_PATH: output, COINGECKO_API_KEY: "", PIPELINE_INPUT_PATH: "", PIPELINE_RECORDS_JSON: "", PIPELINE_TOKENS_JSON: "" },
        stdio: "pipe",
      });
      throw new Error("expected refresh to fail");
    } catch (error) {
      expect((error as { stderr?: Buffer }).stderr?.toString()).toContain("Configure COINGECKO_API_KEY for live refresh or provide an explicit offline pipeline input.");
    }
  });

  it("keeps deployed service and snapshot release paths explicit", () => {
    expect(readTextFileSync(join(process.cwd(), "deploy/the-house.service"), "utf8")).toMatch(/Environment=PORT=3011/);
    const snapshotServiceSource = readTextFileSync(join(process.cwd(), "deploy/the-house-snapshot.service"), "utf8");
    expect(snapshotServiceSource).toMatch(/WorkingDirectory=\/opt\/the-house\/current/);
    expect(snapshotServiceSource).toMatch(/ExecStart=\/opt\/the-house\/current\/scripts\/snapshot-job\.sh/);
    expect(snapshotServiceSource).not.toMatch(/\/usr\/local\/lib\/the-house/);
    const snapshotJobSource = readTextFileSync(join(process.cwd(), "scripts/snapshot-job.sh"), "utf8");
    expect(snapshotJobSource).toMatch(/SNAPSHOT_APP_DIR/);
    expect(snapshotJobSource).toMatch(/printf -v runner_path '%q'/);
    expect(snapshotJobSource.indexOf('mv -f -- "$backup_temporary" "$backup"')).toBeLessThan(snapshotJobSource.indexOf('mv -f -- "$temporary" "$previous"'));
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

  it("rejects invalid schema-2 token enrichment before publication", () => {
    const directory = mkdtempSync(join(tmpdir(), "the-house-qa-"));
    const previous = JSON.stringify({ ...fixture, generatedAt: "2026-01-01T00:00:00.000Z" });
    const invalid = JSON.stringify({
      ...fixture,
      tokens: [{ ...fixture.tokens[0], holders: [{ time: "2026-04-28T00:00:00.000Z", count: -1 }] }],
    });
    writeFileSync(join(directory, "latest.json"), previous);

    expect(() => runSnapshotJob(directory, invalid)).toThrow();
    expect(readFileSync(join(directory, "latest.json"), "utf8")).toBe(previous);
  });

  it("accepts schema-2 token enrichment timestamps accepted by the snapshot contract", () => {
    const directory = mkdtempSync(join(tmpdir(), "the-house-qa-"));
    const valid = JSON.stringify({
      ...fixture,
      tokens: [{ ...fixture.tokens[0], holders: [{ time: "2026-04-28T24:00:00Z", count: 1 }] }],
    });

    runSnapshotJob(directory, valid);

    expect(JSON.parse(readFileSync(join(directory, "latest.json"), "utf8")).tokens[0].holders[0].time).toBe("2026-04-28T24:00:00Z");
  });

  it("retains the last readable rollback copy when the current snapshot is invalid", () => {
    const directory = mkdtempSync(join(tmpdir(), "the-house-qa-"));
    const rollback = JSON.stringify({ ...fixture, generatedAt: "2025-12-31T00:00:00.000Z" });
    const next = JSON.stringify({ ...fixture, generatedAt: "2026-01-02T00:00:00.000Z" });
    writeFileSync(join(directory, "latest.json"), JSON.stringify({ broken: true }));
    writeFileSync(join(directory, "latest.json.previous"), rollback);

    runSnapshotJob(directory, next);

    expect(JSON.parse(readFileSync(join(directory, "latest.json"), "utf8")).generatedAt).toBe("2026-01-02T00:00:00.000Z");
    expect(readFileSync(join(directory, "latest.json.previous"), "utf8")).toBe(rollback);
  });
});
