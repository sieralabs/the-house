import test from "node:test";
import assert from "node:assert/strict";
import { encodeBase58, isValidSolanaAddress } from "../src/lib/wallet.ts";

test("accepts a canonical 32-byte Solana address", () => {
  const address = "11111111111111111111111111111111";
  assert.equal(isValidSolanaAddress(address), true);
});

test("rejects malformed, non-canonical, and wrong-size addresses", () => {
  assert.equal(isValidSolanaAddress("0OIl"), false);
  assert.equal(isValidSolanaAddress("1111111111111111111111111111111"), false);
  assert.equal(isValidSolanaAddress("111111111111111111111111111111111"), false);
  assert.equal(isValidSolanaAddress("11111111111111111111111111111110"), false);
});

test("base58 round trips a 32-byte public key", () => {
  const bytes = Uint8Array.from({ length: 32 }, (_, index) => index);
  assert.equal(encodeBase58(bytes), "1thX6LZfHDZZKUs92febYZhYRcXddmzfzF2NvTkPNE");
});
