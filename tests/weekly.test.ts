import { describe, expect, it } from "vitest";
import { humanCoverageGap } from "@/lib/weekly";

describe("weekly coverage notes", () => {
  it("preserves separators inside rejected token identifiers", () => {
    expect(humanCoverageGap("foo: no top-trader rows_xyz: invalid token id rejected from universe")).toBe(
      "foo: no top-trader rows_xyz: provider token identifier was invalid, so that market was omitted from coverage.",
    );
  });

  it("does not call zero validated trader rows partial coverage", () => {
    expect(humanCoverageGap("token-a: no top-trader rows passed wallet, realized-PnL, activity, and timestamp validation")).toBe(
      "token-a: no validated trader evidence was recorded for this token.",
    );
  });
});
