const BASE58 = /^[1-9A-HJ-NP-Za-km-z]+$/;

/** Solana public keys are 32 bytes encoded as 32–44 base58 characters. */
export function isValidSolanaAddress(value: string): boolean {
  return value.length >= 32 && value.length <= 44 && BASE58.test(value);
}
