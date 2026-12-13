import { describe, expect, it } from "vitest";
import { sanitizeDisplayText } from "@/lib/sanitize";

describe("sanitizeDisplayText", () => {
  it("preserves legitimate Solana symbols and names", () => {
    expect(sanitizeDisplayText("BONK")).toBe("BONK");
    expect(sanitizeDisplayText("Wrapped SOL")).toBe("Wrapped SOL");
    expect(sanitizeDisplayText("  FARTCOIN  ")).toBe("FARTCOIN");
    expect(sanitizeDisplayText("Spice")).toBe("Spice");
  });

  it("masks offensive slur tokens at display time and handles empty strings", () => {
    expect(sanitizeDisplayText("")).toBe("Unlabelled");
    expect(sanitizeDisplayText(null)).toBe("Unlabelled");
    expect(sanitizeDisplayText("nigger")).toBe("[filtered]");
    expect(sanitizeDisplayText("spic")).toBe("[filtered]");
  });
});
