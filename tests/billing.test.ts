import { generateKeyPairSync, sign } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PublicKey, type ParsedTransactionWithMeta } from "@solana/web3.js";
import { HouseBillingKeystore } from "@/lib/server/billing/keystore";
import {
  deriveTreasuryUsdcAta,
  verifyParsedUsdcTransaction,
} from "@/lib/server/billing/usdc-verify";
import {
  getTreasuryAddress,
  USDC_MINT_MAINNET,
} from "@/lib/server/billing/constants";

const BASE58_ALPHABET =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function encodeBase58(bytes: Uint8Array): string {
  const zero = BigInt(0);
  const shift8 = BigInt(8);
  const base58 = BigInt(58);
  let num = zero;
  for (const byte of bytes) {
    num = (num << shift8) + BigInt(byte);
  }
  const chars: string[] = [];
  while (num > zero) {
    chars.push(BASE58_ALPHABET[Number(num % base58)]);
    num /= base58;
  }
  for (const byte of bytes) {
    if (byte === 0) chars.push("1");
    else break;
  }
  return chars.reverse().join("") || "1";
}

function createEd25519TestWallet() {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const spkiDer = publicKey.export({ format: "der", type: "spki" });
  const rawPub = spkiDer.subarray(spkiDer.length - 32);
  const address = new PublicKey(rawPub).toBase58();
  return {
    address,
    signMessage(message: string): string {
      const sig = sign(null, Buffer.from(message, "utf8"), privateKey);
      return encodeBase58(sig);
    },
  };
}

function withTempStore<T>(fn: (store: HouseBillingKeystore) => T): T {
  const dir = mkdtempSync(path.join(os.tmpdir(), "house-billing-"));
  const dbPath = path.join(dir, "billing.db");
  const store = new HouseBillingKeystore(dbPath);
  try {
    return fn(store);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

async function withTempStoreAsync<T>(
  fn: (store: HouseBillingKeystore) => Promise<T>,
): Promise<T> {
  const dir = mkdtempSync(path.join(os.tmpdir(), "house-billing-"));
  const dbPath = path.join(dir, "billing.db");
  const store = new HouseBillingKeystore(dbPath);
  try {
    return await fn(store);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

function buildMockParsedUsdcTx(params: {
  sender: string;
  treasury: string;
  memo: string;
  amountAtomic: number;
  preTreasuryAtomic?: number;
  postTreasuryAtomic?: number;
}): ParsedTransactionWithMeta {
  const treasuryAta = deriveTreasuryUsdcAta(params.treasury, USDC_MINT_MAINNET);
  const preAmount = String(params.preTreasuryAtomic ?? 0);
  const postAmount = String(
    params.postTreasuryAtomic ?? params.amountAtomic,
  );
  return {
    slot: 300_000_000,
    blockTime: 1_797_000_000,
    transaction: {
      signatures: ["5".repeat(88)],
      message: {
        recentBlockhash: "11111111111111111111111111111111",
        accountKeys: [
          {
            pubkey: new PublicKey(params.sender),
            signer: true,
            writable: true,
          },
          {
            pubkey: new PublicKey(treasuryAta),
            signer: false,
            writable: true,
          },
        ],
        instructions: [
          {
            program: "spl-token",
            programId: new PublicKey(
              "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
            ),
            parsed: {
              type: "transferChecked",
              info: {
                authority: params.sender,
                destination: treasuryAta,
                mint: USDC_MINT_MAINNET,
                tokenAmount: {
                  amount: String(params.amountAtomic),
                  decimals: 6,
                },
              },
            },
          },
          {
            program: "spl-memo",
            programId: new PublicKey(
              "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr",
            ),
            parsed: params.memo,
          },
        ],
      },
    },
    meta: {
      err: null,
      fee: 5000,
      preBalances: [1_000_000, 2_039_280],
      postBalances: [995_000, 2_039_280],
      innerInstructions: [],
      preTokenBalances: [
        {
          accountIndex: 1,
          mint: USDC_MINT_MAINNET,
          uiTokenAmount: {
            amount: preAmount,
            decimals: 6,
            uiAmount: Number(preAmount) / 1e6,
            uiAmountString: String(Number(preAmount) / 1e6),
          },
        },
      ],
      postTokenBalances: [
        {
          accountIndex: 1,
          mint: USDC_MINT_MAINNET,
          uiTokenAmount: {
            amount: postAmount,
            decimals: 6,
            uiAmount: Number(postAmount) / 1e6,
            uiAmountString: String(Number(postAmount) / 1e6),
          },
        },
      ],
    },
  } as unknown as ParsedTransactionWithMeta;
}

describe("billing Ed25519 auth, SQLite metering & Mainnet USDC verification", () => {
  it("authenticates Ed25519 challenge once and enforces trial + API metering", () => {
    withTempStore((store) => {
      const wallet = createEd25519TestWallet();
      const ch = store.createChallenge(wallet.address, 1_000);
      expect(ch.ok).toBe(true);
      if (!ch.ok) return;

      const sig = wallet.signMessage(ch.data.message);
      const badVerify = store.verifyChallenge(
        wallet.address,
        ch.data.nonce,
        "1".repeat(64),
        2_000,
      );
      expect(badVerify.ok).toBe(false);

      const session = store.verifyChallenge(
        wallet.address,
        ch.data.nonce,
        sig,
        2_000,
      );
      expect(session.ok).toBe(true);
      if (!session.ok) return;
      expect(store.resolveSession(session.data.token, 3_000)).toBe(
        wallet.address,
      );

      // Single-use nonce replay rejected
      const replay = store.verifyChallenge(
        wallet.address,
        ch.data.nonce,
        sig,
        4_000,
      );
      expect(replay.ok).toBe(false);

      // Explorer key mint & metering
      const explorerKey = store.createApiKey(
        wallet.address,
        "Explorer Test",
        5_000,
      );
      expect(explorerKey.ok).toBe(true);
      if (!explorerKey.ok) return;
      expect(explorerKey.data.rawKey.startsWith("th_live_")).toBe(true);

      const hit = store.authenticateAndMeterApiKey(
        explorerKey.data.rawKey,
        6_000,
      );
      expect(hit.ok).toBe(true);
      if (hit.ok) {
        expect(hit.tier).toBe("explorer");
        expect(hit.monthUsage).toBe(1);
      }

      // 14-day Pro trial activation is one-time per wallet
      const trial = store.activateProTrial(wallet.address, 7_000);
      expect(trial.ok).toBe(true);
      expect(store.getWalletPlan(wallet.address, 8_000).tier).toBe("pro_trial");

      const secondTrial = store.activateProTrial(wallet.address, 9_000);
      expect(secondTrial.ok).toBe(false);

      // Revoked key fails authentication immediately
      const rev = store.revokeApiKey(
        wallet.address,
        explorerKey.data.key.id,
        10_000,
      );
      expect(rev.ok).toBe(true);
      const afterRevoke = store.authenticateAndMeterApiKey(
        explorerKey.data.rawKey,
        11_000,
      );
      expect(afterRevoke.ok).toBe(false);
    });
  });

  it("verifies parsed Mainnet SPL USDC transferChecked + memo strictly", () => {
    const wallet = createEd25519TestWallet();
    const treasury = getTreasuryAddress();
    const validTx = buildMockParsedUsdcTx({
      sender: wallet.address,
      treasury,
      memo: "th:abcd1234",
      amountAtomic: 10_000_000,
    });

    const pass = verifyParsedUsdcTransaction(validTx, {
      expectedSender: wallet.address,
      treasury,
      usdcMint: USDC_MINT_MAINNET,
      amountAtomic: 10_000_000,
      expectedMemo: "th:abcd1234",
    });
    expect(pass.ok).toBe(true);

    const wrongSender = verifyParsedUsdcTransaction(validTx, {
      expectedSender: createEd25519TestWallet().address,
      treasury,
      usdcMint: USDC_MINT_MAINNET,
      amountAtomic: 10_000_000,
      expectedMemo: "th:abcd1234",
    });
    expect(wrongSender).toMatchObject({ ok: false, code: "wrong_sender" });

    const wrongMemo = verifyParsedUsdcTransaction(validTx, {
      expectedSender: wallet.address,
      treasury,
      usdcMint: USDC_MINT_MAINNET,
      amountAtomic: 10_000_000,
      expectedMemo: "th:different",
    });
    expect(wrongMemo).toMatchObject({ ok: false, code: "missing_memo" });

    const shortDelta = buildMockParsedUsdcTx({
      sender: wallet.address,
      treasury,
      memo: "th:abcd1234",
      amountAtomic: 10_000_000,
      preTreasuryAtomic: 5_000_000,
      postTreasuryAtomic: 10_000_000,
    });
    const deltaFail = verifyParsedUsdcTransaction(shortDelta, {
      expectedSender: wallet.address,
      treasury,
      usdcMint: USDC_MINT_MAINNET,
      amountAtomic: 10_000_000,
      expectedMemo: "th:abcd1234",
    });
    expect(deltaFail).toMatchObject({
      ok: false,
      code: "balance_delta_insufficient",
    });
  });

  it("upgrades plan on confirmed intent and blocks tx signature replay", async () => {
    await withTempStoreAsync(async (store) => {
      const wallet = createEd25519TestWallet();
      const intentRes = store.createBillingIntent(wallet.address, "pro", 1_000);
      expect(intentRes.ok).toBe(true);
      if (!intentRes.ok) return;

      const sig = "2".repeat(88);
      const confirmRes = await store.confirmBillingIntent(
        wallet.address,
        intentRes.data.id,
        sig,
        async () => ({ ok: true, blockTimeMs: 2_000 }),
        2_000,
      );
      expect(confirmRes.ok).toBe(true);
      expect(store.getWalletPlan(wallet.address, 3_000).tier).toBe("pro");
      expect(store.getPublicStats(3_000).confirmedPaidPasses).toBe(1);

      // Replaying the same tx signature on a fresh intent must fail
      const secondIntent = store.createBillingIntent(
        wallet.address,
        "institutional",
        4_000,
      );
      expect(secondIntent.ok).toBe(true);
      if (!secondIntent.ok) return;
      const replayConfirm = await store.confirmBillingIntent(
        wallet.address,
        secondIntent.data.id,
        sig,
        async () => ({ ok: true, blockTimeMs: 5_000 }),
        5_000,
      );
      expect(replayConfirm).toMatchObject({
        ok: false,
        code: "tx_already_redeemed",
      });
    });
  });
});
