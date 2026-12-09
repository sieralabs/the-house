import { createHmac, randomBytes, timingSafeEqual, verify } from "node:crypto";
import { decodeBase58, isValidSolanaAddress, validateReadOnlySignInMessage } from "@/lib/wallet";

const CHALLENGE_TTL_SECONDS = 300;
const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

function secret(): string {
  const value = process.env.WALLET_SIGNIN_SECRET?.trim();
  if (!value) throw new Error("WALLET_SIGNIN_SECRET is not configured");
  return value;
}

function mac(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

export function issueWalletChallenge(nowSeconds = Math.floor(Date.now() / 1000)): string {
  const payload = `${nowSeconds}.${randomBytes(18).toString("base64url")}`;
  return `${payload}.${mac(payload)}`;
}

function validChallenge(nonce: string, nowSeconds: number): boolean {
  const parts = nonce.split(".");
  if (parts.length !== 3 || !/^\d+$/.test(parts[0])) return false;
  const issuedAt = Number(parts[0]);
  if (!Number.isSafeInteger(issuedAt) || nowSeconds - issuedAt < 0 || nowSeconds - issuedAt > CHALLENGE_TTL_SECONDS) return false;
  const expected = mac(`${parts[0]}.${parts[1]}`);
  const actual = Buffer.from(parts[2], "base64url");
  const wanted = Buffer.from(expected, "base64url");
  return actual.length === wanted.length && timingSafeEqual(actual, wanted);
}

export function verifyReadOnlySignature(input: { address: unknown; nonce: unknown; message: unknown; signatureBase64: unknown }, nowSeconds = Math.floor(Date.now() / 1000)): boolean {
  if (!isValidSolanaAddress(input.address) || typeof input.nonce !== "string" || !validChallenge(input.nonce, nowSeconds) || !validateReadOnlySignInMessage(input.address, input.nonce, input.message) || typeof input.signatureBase64 !== "string") return false;
  const publicKey = decodeBase58(input.address);
  if (!publicKey) return false;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(input.signatureBase64) || input.signatureBase64.length % 4 !== 0) return false;
  let signature: Buffer;
  try { signature = Buffer.from(input.signatureBase64, "base64"); } catch { return false; }
  if (signature.length !== 64) return false;
  const key = { key: Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(publicKey)]), format: "der", type: "spki" } as const;
  return verify(null, Buffer.from(input.message), key, signature);
}
