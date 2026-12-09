import { describe, expect, it } from "vitest";
import { encodeBase58, isValidSolanaAddress } from "@/lib/wallet";

describe("Solana wallet validation", () => {
  it("accepts a canonical 32-byte Solana address", () => {
    expect(isValidSolanaAddress("11111111111111111111111111111111")).toBe(true);
  });

  it("rejects malformed, non-canonical, and wrong-size addresses", () => {
    expect(isValidSolanaAddress("0OIl")).toBe(false);
    expect(isValidSolanaAddress("1111111111111111111111111111111")).toBe(false);
    expect(isValidSolanaAddress("111111111111111111111111111111111")).toBe(false);
    expect(isValidSolanaAddress("11111111111111111111111111111110")).toBe(false);
  });

  it("base58 round trips a 32-byte public key", () => {
    const bytes = Uint8Array.from({ length: 32 }, (_, index) => index);
    expect(encodeBase58(bytes)).toBe("1thX6LZfHDZZKUs92febYZhYRcXddmzfzF2NvTkPNE");
  });
});
