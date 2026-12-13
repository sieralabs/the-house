import { describe, expect, it } from "vitest";
import { formatRealizedUsd } from "@/lib/format";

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
  });
});
