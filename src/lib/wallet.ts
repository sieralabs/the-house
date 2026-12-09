const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const BASE58_PATTERN = /^[1-9A-HJ-NP-Za-km-z]+$/;

export function decodeBase58(value: string): Uint8Array | null {
  if (!value || !BASE58_PATTERN.test(value)) return null;

  let number = BigInt(0);
  for (const character of value) {
    const digit = BASE58_ALPHABET.indexOf(character);
    if (digit < 0) return null;
    number = number * BigInt(58) + BigInt(digit);
  }

  const bytes: number[] = [];
  while (number > BigInt(0)) {
    bytes.push(Number(number & BigInt(255)));
    number /= BigInt(256);
  }
  bytes.reverse();

  let leadingZeroes = 0;
  while (leadingZeroes < value.length && value[leadingZeroes] === "1") {
    leadingZeroes += 1;
  }
  return Uint8Array.from([...new Array(leadingZeroes).fill(0), ...bytes]);
}

export function encodeBase58(bytes: Uint8Array): string {
  if (bytes.length === 0) return "";
  let number = BigInt(0);
  for (const byte of bytes) number = number * BigInt(256) + BigInt(byte);

  const digits: string[] = [];
  while (number > BigInt(0)) {
    digits.push(BASE58_ALPHABET[Number(number % BigInt(58))]);
    number /= BigInt(58);
  }

  let leadingZeroes = 0;
  while (leadingZeroes < bytes.length && bytes[leadingZeroes] === 0) {
    leadingZeroes += 1;
  }
  return "1".repeat(leadingZeroes) + (digits.length ? digits.reverse().join("") : "");
}

export function isValidSolanaAddress(value: unknown): value is string {
  if (typeof value !== "string" || value.length < 32 || value.length > 44) return false;
  const decoded = decodeBase58(value);
  return decoded?.length === 32 && encodeBase58(decoded) === value;
}

export function createReadOnlySignInMessage(address: string, nonce: string): string {
  return `The House read-only sign-in\nWallet: ${address}\nNonce: ${nonce}\nThis message does not authorize transactions.`;
}
