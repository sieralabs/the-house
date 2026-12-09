const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const BASE58_PATTERN = /^[1-9A-HJ-NP-Za-km-z]+$/;

export type WalletProviderName = "phantom" | "solflare";

export interface ReadOnlyWalletProvider {
  publicKey?: { toString(): string };
  connect: () => Promise<{ publicKey?: { toString(): string } } | void>;
  signMessage: (message: Uint8Array, display?: string) => Promise<{ signature: Uint8Array } | Uint8Array>;
}

export interface ReadOnlySignInResult {
  provider: WalletProviderName;
  address: string;
  message: string;
  signatureBase64: string;
  nonce: string;
}

export interface ShareResultPayload {
  width: 1200;
  height: 630;
  path: string;
  title: string;
  text: string;
  verdict: string;
  analysisWindow: string;
}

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
  while (leadingZeroes < value.length && value[leadingZeroes] === "1") leadingZeroes += 1;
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
  while (leadingZeroes < bytes.length && bytes[leadingZeroes] === 0) leadingZeroes += 1;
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

export function validateReadOnlySignInMessage(address: unknown, nonce: unknown, message: unknown): message is string {
  return isValidSolanaAddress(address) && typeof nonce === "string" && nonce.length > 0 && message === createReadOnlySignInMessage(address, nonce);
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export async function connectReadOnlyWallet(providerName: WalletProviderName, provider: ReadOnlyWalletProvider, nonce: string): Promise<ReadOnlySignInResult> {
  const connected = await provider.connect();
  const address = connected?.publicKey?.toString() ?? provider.publicKey?.toString() ?? "";
  if (!isValidSolanaAddress(address)) throw new Error("The wallet did not return a valid Solana address.");
  const message = createReadOnlySignInMessage(address, nonce);
  const encoded = new TextEncoder().encode(message);
  const signed = await provider.signMessage(encoded, "utf8");
  const signature = signed instanceof Uint8Array ? signed : signed.signature;
  if (!(signature instanceof Uint8Array) || signature.length !== 64) throw new Error("The wallet returned an invalid read-only signature.");
  return { provider: providerName, address, message, signatureBase64: bytesToBase64(signature), nonce };
}

export function sharePathForAddress(address: string): string {
  return `/wallet/${encodeURIComponent(address)}`;
}

export function createShareResultPayload(address: string, verdict: string, analysisWindow: string): ShareResultPayload {
  const verdictText = verdict === "qualified-exit-liquidity" ? "qualified as exit liquidity" : verdict.replaceAll("-", " ");
  const shortAddress = `${address.slice(0, 4)}…${address.slice(-4)}`;
  return {
    width: 1200,
    height: 630,
    path: sharePathForAddress(address),
    title: "The House wallet result",
    text: `The House: ${shortAddress} ${verdictText}. Snapshot ${analysisWindow}.`,
    verdict,
    analysisWindow,
  };
}
