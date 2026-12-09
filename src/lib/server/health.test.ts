import { describe, expect, it } from "vitest";
import { snapshot } from "@/data/snapshot";
import { getHealthResponse } from "@/lib/server/health";
import { DEFAULT_SNAPSHOT_PATH, getSnapshot, getSnapshotPath } from "@/lib/server/snapshot";

describe("snapshot configuration", () => {
  it("uses the default VPS path when no override is supplied", () => {
    expect(getSnapshotPath({ ...process.env, SNAPSHOT_PATH: "" })).toBe(DEFAULT_SNAPSHOT_PATH);
  });

  it("uses the checked-in fixture when the configured file is absent", () => {
    expect(
      getSnapshot({
        ...process.env,
        SNAPSHOT_PATH: "/tmp/the-house-test-snapshot-does-not-exist.json",
      }),
    ).toEqual(snapshot);
  });
});

describe("health response", () => {
  it("reports fixture availability without making a network request", () => {
    expect(getHealthResponse(snapshot)).toEqual({
      status: "ok",
      service: "the-house",
      snapshot: {
        available: snapshot.generatedAt !== null,
        generatedAt: snapshot.generatedAt,
        source: snapshot.source,
      },
    });
  });
});
