import { createPublicKey, verify } from "node:crypto";
import { PublicKey } from "@solana/web3.js";

const BASE58_ALPHABET =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const BASE58_INDEX = new Map(
  [...BASE58_ALPHABET].map((char, idx) => [char, idx]),
);
const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

export function decodeBase58Fixed(
  value: string,
  expectedBytes: number,
): Uint8Array | null {
  if (typeof value !== "string" || value.length === 0) return null;
  const zero = BigInt(0);
  const base58 = BigInt(58);
  const mask255 = BigInt(255);
  const shift8 = BigInt(8);
  let num = zero;
  for (const ch of value) {
    const digit = BASE58_INDEX.get(ch);
    if (digit === undefined) return null;
    num = num * base58 + BigInt(digit);
  }
  const bytes: number[] = [];
  while (num > zero) {
    bytes.push(Number(num & mask255));
    num >>= shift8;
  }
  let leadingZeros = 0;
  while (leadingZeros < value.length && value[leadingZeros] === "1") {
    leadingZeros += 1;
  }
  for (let i = 0; i < leadingZeros; i += 1) bytes.push(0);
  const decoded = Uint8Array.from(bytes.reverse());
  return decoded.length === expectedBytes ? decoded : null;
}

export function verifyWalletSignature(
  walletBase58: string,
  message: string,
  signatureBase58: string,
): boolean {
  if (
    typeof walletBase58 !== "string" ||
    typeof message !== "string" ||
    typeof signatureBase58 !== "string"
  ) {
    return false;
  }
  let walletBytes: Uint8Array;
  try {
    const pub = new PublicKey(walletBase58);
    if (pub.toBase58() !== walletBase58) return false;
    walletBytes = pub.toBytes();
  } catch {
    return false;
  }
  if (walletBytes.length !== 32) return false;

  const trimmedSig = signatureBase58.trim();
  if (trimmedSig.length === 0 || trimmedSig.length > 88) return false;

  const sigBytes = decodeBase58Fixed(trimmedSig, 64);
  if (!sigBytes) return false;

  try {
    const spki = Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(walletBytes)]);
    const keyObject = createPublicKey({
      key: spki,
      format: "der",
      type: "spki",
    });
    return verify(
      null,
      Buffer.from(message, "utf8"),
      keyObject,
      Buffer.from(sigBytes),
    );
  } catch {
    return false;
  }
}
