import { describe, expect, it } from "vitest";
import {
  formatExactUsd,
  formatRealizedUsd,
  formatUtcTimestamp,
  shortSolanaAddress,
  summarizeTopHoldersShare,
} from "@/lib/format";

describe("formatRealizedUsd", () => {
  it("preserves real sub-dollar and sub-cent amounts instead of rounding to $0", () => {
    expect(formatRealizedUsd(0.4863657197)).toBe("$0.49");
    expect(formatRealizedUsd(0.00104469)).toBe("$0.00104");
    expect(formatRealizedUsd(0.0005657)).toBe("$0.000566");
    expect(formatRealizedUsd(-0.0042)).toBe("−$0.0042");
  });

  it("formats standard and large USD values cleanly", () => {
    expect(formatRealizedUsd(43.2)).toBe("$43.20");
    expect(formatRealizedUsd(4339.2)).toBe("$4,339");
    expect(formatRealizedUsd(0)).toBe("$0.00");
    expect(formatRealizedUsd(null, "Unavailable")).toBe("Unavailable");
    expect(formatExactUsd(427.94)).toBe("$427.94");
    expect(formatExactUsd(-12.3)).toBe("−$12.30");
  });
});

describe("formatUtcTimestamp and shortSolanaAddress", () => {
  it("formats valid ISO timestamps cleanly in UTC and falls back safely", () => {
    expect(formatUtcTimestamp("2026-12-13T06:10:18.547Z")).toBe(
      "Dec 13, 2026, 06:10 UTC",
    );
    expect(formatUtcTimestamp(null, "Unavailable")).toBe("Unavailable");
    expect(formatUtcTimestamp("not-a-date")).toBe("not-a-date");
  });

  it("truncates canonical 44-character addresses cleanly", () => {
    expect(
      shortSolanaAddress("12rs7VjWEov78pu3fJGiV9wc6Ahev7RTUu8VwwzU5Ej4"),
    ).toBe("12rs…5Ej4");
    expect(shortSolanaAddress("SOL")).toBe("SOL");
  });

  it("summarizes real top-holder shares and returns null when absent", () => {
    expect(
      summarizeTopHoldersShare([
        { sharePercent: 80.05 },
        { sharePercent: 4.9554 },
        { sharePercent: 0.52 },
      ]),
    ).toEqual({ totalPercent: 85.5, count: 3, largestPercent: 80.1 });
    expect(summarizeTopHoldersShare([{ sharePercent: null }])).toBeNull();
    expect(summarizeTopHoldersShare([])).toBeNull();
  });
});
