import { createHash, randomBytes } from "node:crypto";
import { accessSync, constants as fsConstants, mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  API_TIERS,
  getSiwsDomain,
  getTreasuryAddress,
  isCanonicalSolanaAddress,
  USDC_MINT_MAINNET,
  type ApiTierId,
} from "./constants";
import { verifyWalletSignature } from "./ed25519";
import {
  deriveTreasuryUsdcAta,
  verifyUsdcTransferOnChain,
  type VerifyUsdcParams,
  type VerifyUsdcResult,
} from "./usdc-verify";

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const INTENT_TTL_MS = 30 * 60 * 1000;
const MAX_ACTIVE_KEYS_PER_WALLET = 5;
const RPM_WINDOW_MS = 60_000;
const VPS_BILLING_DIR = "/var/lib/the-house/billing";

export interface AuthChallenge {
  nonce: string;
  domain: string;
  message: string;
  expiresAt: string;
}

export interface WalletSession {
  token: string;
  wallet: string;
  expiresAt: string;
}

export interface ApiKeySummary {
  id: string;
  keyPrefix: string;
  label: string;
  tier: ApiTierId;
  rpmLimit: number;
  monthlyQuota: number;
  monthUsage: number;
  createdAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
}

export interface IssuedApiKey {
  rawKey: string;
  key: ApiKeySummary;
}

export interface BillingIntent {
  id: string;
  wallet: string;
  tier: "pro" | "institutional";
  amountAtomic: number;
  priceUsdc: number;
  memo: string;
  treasury: string;
  treasuryUsdcAta: string;
  usdcMint: string;
  status: "pending" | "confirmed" | "canceled";
  txSignature: string | null;
  createdAt: string;
  expiresAt: string;
  confirmedAt: string | null;
}

export interface BillingPublicStats {
  totalIssuedKeys: number;
  activeTrialWallets: number;
  confirmedPaidPasses: number;
  totalMeteredRequests: number;
}

export type KeyMeterResult =
  | {
      ok: true;
      keyId: string;
      keyPrefix: string;
      tier: ApiTierId;
      rpmLimit: number;
      monthlyQuota: number;
      monthUsage: number;
      remainingMonth: number;
      remainingMinute: number;
    }
  | { ok: false; status: 401 | 429; code: string; message: string };

export type StoreResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code: string; message: string };

function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function monthBucket(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 7);
}

export function resolveBillingDbPath(): string {
  const configured = process.env.HOUSE_BILLING_DB_PATH?.trim();
  if (configured) return configured;
  try {
    accessSync(VPS_BILLING_DIR, fsConstants.W_OK);
    return path.join(VPS_BILLING_DIR, "billing.db");
  } catch {
    try {
      accessSync("/var/lib/the-house", fsConstants.W_OK);
      mkdirSync(VPS_BILLING_DIR, { recursive: true });
      return path.join(VPS_BILLING_DIR, "billing.db");
    } catch {
      return path.join(process.cwd(), ".data", "house-billing.db");
    }
  }
}

export class HouseBillingKeystore {
  private readonly db: DatabaseSync;
  private readonly rpmBuckets = new Map<string, number[]>();

  constructor(dbPath = resolveBillingDbPath()) {
    mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA busy_timeout = 5000;

      CREATE TABLE IF NOT EXISTS auth_challenges (
        nonce TEXT PRIMARY KEY,
        wallet TEXT NOT NULL,
        message TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        used_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS wallet_sessions (
        token_hash TEXT PRIMARY KEY,
        wallet TEXT NOT NULL,
        expires_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS wallet_plans (
        wallet TEXT PRIMARY KEY,
        tier TEXT NOT NULL,
        expires_at INTEGER,
        trial_used INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS api_keys (
        id TEXT PRIMARY KEY,
        wallet TEXT NOT NULL,
        key_hash TEXT UNIQUE NOT NULL,
        key_prefix TEXT NOT NULL,
        label TEXT NOT NULL,
        tier TEXT NOT NULL,
        rpm_limit INTEGER NOT NULL,
        monthly_quota INTEGER NOT NULL,
        month_key TEXT NOT NULL,
        month_usage INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        expires_at INTEGER,
        revoked_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS billing_intents (
        id TEXT PRIMARY KEY,
        wallet TEXT NOT NULL,
        tier TEXT NOT NULL,
        amount_atomic INTEGER NOT NULL,
        memo TEXT NOT NULL,
        treasury TEXT NOT NULL,
        usdc_mint TEXT NOT NULL,
        status TEXT NOT NULL,
        tx_signature TEXT UNIQUE,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        confirmed_at INTEGER
      );
    `);
  }

  close(): void {
    this.db.close();
  }

  createChallenge(
    wallet: string,
    nowMs = Date.now(),
  ): StoreResult<AuthChallenge> {
    if (!isCanonicalSolanaAddress(wallet)) {
      return {
        ok: false,
        status: 400,
        code: "invalid_wallet",
        message: "Wallet must be a canonical on-curve Solana address.",
      };
    }
    const nonce = randomBytes(16).toString("hex");
    const domain = getSiwsDomain();
    const expiresAtMs = nowMs + CHALLENGE_TTL_MS;
    const issuedAt = new Date(nowMs).toISOString();
    const expiresAt = new Date(expiresAtMs).toISOString();
    const message = [
      `${domain} wants you to sign in with your Solana account:`,
      wallet,
      "",
      "Authenticate to The House API Key & Mainnet USDC Billing Console.",
      `URI: https://${domain}`,
      `Nonce: ${nonce}`,
      `Issued At: ${issuedAt}`,
      `Expiration Time: ${expiresAt}`,
    ].join("\n");

    this.db
      .prepare(
        "INSERT INTO auth_challenges (nonce, wallet, message, expires_at) VALUES (?, ?, ?, ?)",
      )
      .run(nonce, wallet, message, expiresAtMs);

    return { ok: true, data: { nonce, domain, message, expiresAt } };
  }

  verifyChallenge(
    wallet: string,
    nonce: string,
    signature: string,
    nowMs = Date.now(),
  ): StoreResult<WalletSession> {
    if (!isCanonicalSolanaAddress(wallet)) {
      return {
        ok: false,
        status: 400,
        code: "invalid_wallet",
        message: "Invalid Solana wallet address.",
      };
    }
    const row = this.db
      .prepare(
        "SELECT nonce, wallet, message, expires_at, used_at FROM auth_challenges WHERE nonce = ?",
      )
      .get(nonce) as
      | {
          nonce: string;
          wallet: string;
          message: string;
          expires_at: number;
          used_at: number | null;
        }
      | undefined;

    if (!row || row.wallet !== wallet) {
      return {
        ok: false,
        status: 401,
        code: "challenge_not_found",
        message: "Sign-in challenge was not found for this wallet.",
      };
    }
    if (row.used_at !== null || row.expires_at <= nowMs) {
      return {
        ok: false,
        status: 401,
        code: "challenge_expired",
        message: "Sign-in challenge expired or already used.",
      };
    }
    if (!verifyWalletSignature(wallet, row.message, signature)) {
      return {
        ok: false,
        status: 401,
        code: "invalid_signature",
        message: "Ed25519 signature verification failed.",
      };
    }

    const updated = this.db
      .prepare(
        "UPDATE auth_challenges SET used_at = ? WHERE nonce = ? AND used_at IS NULL",
      )
      .run(nowMs, nonce);
    if (updated.changes !== 1) {
      return {
        ok: false,
        status: 401,
        code: "challenge_reused",
        message: "Sign-in challenge was already redeemed.",
      };
    }

    const rawToken = randomBytes(32).toString("hex");
    const expiresAtMs = nowMs + SESSION_TTL_MS;
    this.db
      .prepare(
        "INSERT INTO wallet_sessions (token_hash, wallet, expires_at) VALUES (?, ?, ?)",
      )
      .run(sha256Hex(rawToken), wallet, expiresAtMs);

    return {
      ok: true,
      data: {
        token: rawToken,
        wallet,
        expiresAt: new Date(expiresAtMs).toISOString(),
      },
    };
  }

  resolveSession(rawToken: string, nowMs = Date.now()): string | null {
    if (!rawToken || typeof rawToken !== "string") return null;
    const row = this.db
      .prepare(
        "SELECT wallet, expires_at FROM wallet_sessions WHERE token_hash = ?",
      )
      .get(sha256Hex(rawToken)) as
      | { wallet: string; expires_at: number }
      | undefined;
    if (!row || row.expires_at <= nowMs) return null;
    return row.wallet;
  }

  deleteSession(rawToken: string): void {
    if (!rawToken) return;
    this.db
      .prepare("DELETE FROM wallet_sessions WHERE token_hash = ?")
      .run(sha256Hex(rawToken));
  }

  getWalletPlan(
    wallet: string,
    nowMs = Date.now(),
  ): {
    tier: ApiTierId;
    expiresAt: string | null;
    trialUsed: boolean;
  } {
    const row = this.db
      .prepare(
        "SELECT tier, expires_at, trial_used FROM wallet_plans WHERE wallet = ?",
      )
      .get(wallet) as
      | { tier: ApiTierId; expires_at: number | null; trial_used: number }
      | undefined;

    if (!row) {
      return { tier: "explorer", expiresAt: null, trialUsed: false };
    }
    if (row.expires_at !== null && row.expires_at <= nowMs) {
      return {
        tier: "explorer",
        expiresAt: null,
        trialUsed: row.trial_used === 1,
      };
    }
    return {
      tier: row.tier,
      expiresAt:
        row.expires_at !== null ? new Date(row.expires_at).toISOString() : null,
      trialUsed: row.trial_used === 1,
    };
  }

  activateProTrial(
    wallet: string,
    nowMs = Date.now(),
  ): StoreResult<{ tier: ApiTierId; expiresAt: string }> {
    const current = this.getWalletPlan(wallet, nowMs);
    if (API_TIERS[current.tier].paid) {
      return {
        ok: false,
        status: 409,
        code: "paid_plan_active",
        message: "Wallet already holds an active paid pass.",
      };
    }
    if (current.trialUsed) {
      return {
        ok: false,
        status: 409,
        code: "trial_already_used",
        message: "14-day Pro Trial has already been redeemed by this wallet.",
      };
    }
    const trialSpec = API_TIERS.pro_trial;
    const expiresAtMs = nowMs + (trialSpec.durationDays ?? 14) * 86_400_000;

    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.db
        .prepare(
          `INSERT INTO wallet_plans (wallet, tier, expires_at, trial_used, updated_at)
           VALUES (?, 'pro_trial', ?, 1, ?)
           ON CONFLICT(wallet) DO UPDATE SET
             tier = 'pro_trial',
             expires_at = excluded.expires_at,
             trial_used = 1,
             updated_at = excluded.updated_at`,
        )
        .run(wallet, expiresAtMs, nowMs);

      this.db
        .prepare(
          `UPDATE api_keys SET tier = 'pro_trial', rpm_limit = ?, monthly_quota = ?, expires_at = ?
           WHERE wallet = ? AND revoked_at IS NULL`,
        )
        .run(
          trialSpec.rpmLimit,
          trialSpec.monthlyQuota,
          expiresAtMs,
          wallet,
        );
      this.db.exec("COMMIT");
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }

    return {
      ok: true,
      data: {
        tier: "pro_trial",
        expiresAt: new Date(expiresAtMs).toISOString(),
      },
    };
  }

  listKeys(wallet: string, nowMs = Date.now()): ApiKeySummary[] {
    const bucket = monthBucket(nowMs);
    const rows = this.db
      .prepare(
        `SELECT id, key_prefix, label, tier, rpm_limit, monthly_quota, month_key, month_usage, created_at, expires_at, revoked_at
         FROM api_keys WHERE wallet = ? ORDER BY created_at DESC`,
      )
      .all(wallet) as Array<{
      id: string;
      key_prefix: string;
      label: string;
      tier: ApiTierId;
      rpm_limit: number;
      monthly_quota: number;
      month_key: string;
      month_usage: number;
      created_at: number;
      expires_at: number | null;
      revoked_at: number | null;
    }>;

    return rows.map((row) => ({
      id: row.id,
      keyPrefix: row.key_prefix,
      label: row.label,
      tier: row.tier,
      rpmLimit: row.rpm_limit,
      monthlyQuota: row.monthly_quota,
      monthUsage: row.month_key === bucket ? row.month_usage : 0,
      createdAt: new Date(row.created_at).toISOString(),
      expiresAt:
        row.expires_at !== null ? new Date(row.expires_at).toISOString() : null,
      revokedAt:
        row.revoked_at !== null ? new Date(row.revoked_at).toISOString() : null,
    }));
  }

  createApiKey(
    wallet: string,
    label: string,
    nowMs = Date.now(),
  ): StoreResult<IssuedApiKey> {
    const activeCount = (
      this.db
        .prepare(
          "SELECT COUNT(*) AS cnt FROM api_keys WHERE wallet = ? AND revoked_at IS NULL",
        )
        .get(wallet) as { cnt: number }
    ).cnt;
    if (activeCount >= MAX_ACTIVE_KEYS_PER_WALLET) {
      return {
        ok: false,
        status: 400,
        code: "key_limit_reached",
        message: `Maximum ${MAX_ACTIVE_KEYS_PER_WALLET} active API keys per wallet.`,
      };
    }

    const plan = this.getWalletPlan(wallet, nowMs);
    const spec = API_TIERS[plan.tier];
    const cleanLabel =
      label.trim().slice(0, 48) || `${spec.name} Key`;
    const rawKey = `th_live_${randomBytes(24).toString("hex")}`;
    const id = `key_${randomBytes(8).toString("hex")}`;
    const keyPrefix = rawKey.slice(0, 16);
    const expiresAtMs =
      plan.expiresAt !== null ? Date.parse(plan.expiresAt) : null;
    const bucket = monthBucket(nowMs);

    this.db
      .prepare(
        `INSERT INTO api_keys (id, wallet, key_hash, key_prefix, label, tier, rpm_limit, monthly_quota, month_key, month_usage, created_at, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      )
      .run(
        id,
        wallet,
        sha256Hex(rawKey),
        keyPrefix,
        cleanLabel,
        spec.id,
        spec.rpmLimit,
        spec.monthlyQuota,
        bucket,
        nowMs,
        expiresAtMs,
      );

    return {
      ok: true,
      data: {
        rawKey,
        key: {
          id,
          keyPrefix,
          label: cleanLabel,
          tier: spec.id,
          rpmLimit: spec.rpmLimit,
          monthlyQuota: spec.monthlyQuota,
          monthUsage: 0,
          createdAt: new Date(nowMs).toISOString(),
          expiresAt: plan.expiresAt,
          revokedAt: null,
        },
      },
    };
  }

  revokeApiKey(wallet: string, keyId: string, nowMs = Date.now()): StoreResult<{ revoked: true }> {
    const res = this.db
      .prepare(
        "UPDATE api_keys SET revoked_at = ? WHERE id = ? AND wallet = ? AND revoked_at IS NULL",
      )
      .run(nowMs, keyId, wallet);
    if (res.changes !== 1) {
      return {
        ok: false,
        status: 404,
        code: "key_not_found",
        message: "Active API key not found for this wallet.",
      };
    }
    return { ok: true, data: { revoked: true } };
  }

  authenticateAndMeterApiKey(
    rawKey: string,
    nowMs = Date.now(),
  ): KeyMeterResult {
    if (!rawKey || !rawKey.startsWith("th_live_")) {
      return {
        ok: false,
        status: 401,
        code: "invalid_api_key",
        message: "API key is missing or malformed.",
      };
    }
    const row = this.db
      .prepare(
        `SELECT id, key_prefix, tier, rpm_limit, monthly_quota, month_key, month_usage, expires_at, revoked_at
         FROM api_keys WHERE key_hash = ?`,
      )
      .get(sha256Hex(rawKey)) as
      | {
          id: string;
          key_prefix: string;
          tier: ApiTierId;
          rpm_limit: number;
          monthly_quota: number;
          month_key: string;
          month_usage: number;
          expires_at: number | null;
          revoked_at: number | null;
        }
      | undefined;

    if (!row || row.revoked_at !== null) {
      return {
        ok: false,
        status: 401,
        code: "invalid_api_key",
        message: "API key is invalid or revoked.",
      };
    }
    if (row.expires_at !== null && row.expires_at <= nowMs) {
      return {
        ok: false,
        status: 401,
        code: "expired_api_key",
        message: "API pass expired; renew on /pricing to continue.",
      };
    }

    const bucket = monthBucket(nowMs);
    const currentUsage = row.month_key === bucket ? row.month_usage : 0;
    if (currentUsage >= row.monthly_quota) {
      return {
        ok: false,
        status: 429,
        code: "monthly_quota_exceeded",
        message: `Monthly quota (${row.monthly_quota.toLocaleString("en-US")}) exceeded for ${row.tier}.`,
      };
    }

    const recentHits = (this.rpmBuckets.get(row.id) ?? []).filter(
      (ts) => nowMs - ts < RPM_WINDOW_MS,
    );
    if (recentHits.length >= row.rpm_limit) {
      this.rpmBuckets.set(row.id, recentHits);
      return {
        ok: false,
        status: 429,
        code: "rate_limit_exceeded",
        message: `Rate limit (${row.rpm_limit} req/min) exceeded for ${row.tier}.`,
      };
    }
    recentHits.push(nowMs);
    this.rpmBuckets.set(row.id, recentHits);

    const nextUsage = currentUsage + 1;
    this.db
      .prepare(
        "UPDATE api_keys SET month_key = ?, month_usage = ? WHERE id = ?",
      )
      .run(bucket, nextUsage, row.id);

    return {
      ok: true,
      keyId: row.id,
      keyPrefix: row.key_prefix,
      tier: row.tier,
      rpmLimit: row.rpm_limit,
      monthlyQuota: row.monthly_quota,
      monthUsage: nextUsage,
      remainingMonth: Math.max(0, row.monthly_quota - nextUsage),
      remainingMinute: Math.max(0, row.rpm_limit - recentHits.length),
    };
  }

  createBillingIntent(
    wallet: string,
    tier: "pro" | "institutional",
    nowMs = Date.now(),
  ): StoreResult<BillingIntent> {
    if (!isCanonicalSolanaAddress(wallet)) {
      return {
        ok: false,
        status: 400,
        code: "invalid_wallet",
        message: "Invalid Solana wallet.",
      };
    }
    const spec = API_TIERS[tier];
    const treasury = getTreasuryAddress();
    const treasuryUsdcAta = deriveTreasuryUsdcAta(treasury, USDC_MINT_MAINNET);
    const id = `int_${randomBytes(8).toString("hex")}`;
    const memo = `th:${id.slice(4)}`;
    const expiresAtMs = nowMs + INTENT_TTL_MS;

    this.db
      .prepare(
        `INSERT INTO billing_intents (id, wallet, tier, amount_atomic, memo, treasury, usdc_mint, status, created_at, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
      )
      .run(
        id,
        wallet,
        tier,
        spec.amountAtomic,
        memo,
        treasury,
        USDC_MINT_MAINNET,
        nowMs,
        expiresAtMs,
      );

    return {
      ok: true,
      data: {
        id,
        wallet,
        tier,
        amountAtomic: spec.amountAtomic,
        priceUsdc: spec.priceUsdc,
        memo,
        treasury,
        treasuryUsdcAta,
        usdcMint: USDC_MINT_MAINNET,
        status: "pending",
        txSignature: null,
        createdAt: new Date(nowMs).toISOString(),
        expiresAt: new Date(expiresAtMs).toISOString(),
        confirmedAt: null,
      },
    };
  }

  listIntents(wallet: string): BillingIntent[] {
    const rows = this.db
      .prepare(
        `SELECT id, wallet, tier, amount_atomic, memo, treasury, usdc_mint, status, tx_signature, created_at, expires_at, confirmed_at
         FROM billing_intents WHERE wallet = ? ORDER BY created_at DESC LIMIT 10`,
      )
      .all(wallet) as Array<{
      id: string;
      wallet: string;
      tier: "pro" | "institutional";
      amount_atomic: number;
      memo: string;
      treasury: string;
      usdc_mint: string;
      status: "pending" | "confirmed" | "canceled";
      tx_signature: string | null;
      created_at: number;
      expires_at: number;
      confirmed_at: number | null;
    }>;

    return rows.map((row) => ({
      id: row.id,
      wallet: row.wallet,
      tier: row.tier,
      amountAtomic: row.amount_atomic,
      priceUsdc: API_TIERS[row.tier].priceUsdc,
      memo: row.memo,
      treasury: row.treasury,
      treasuryUsdcAta: deriveTreasuryUsdcAta(row.treasury, row.usdc_mint),
      usdcMint: row.usdc_mint,
      status: row.status,
      txSignature: row.tx_signature,
      createdAt: new Date(row.created_at).toISOString(),
      expiresAt: new Date(row.expires_at).toISOString(),
      confirmedAt:
        row.confirmed_at !== null
          ? new Date(row.confirmed_at).toISOString()
          : null,
    }));
  }

  async confirmBillingIntent(
    wallet: string,
    intentId: string,
    txSignature: string,
    verifier: (params: VerifyUsdcParams) => Promise<VerifyUsdcResult> = verifyUsdcTransferOnChain,
    nowMs = Date.now(),
  ): Promise<
    StoreResult<{
      intent: BillingIntent;
      plan: { tier: ApiTierId; expiresAt: string };
      issuedKey: IssuedApiKey | null;
    }>
  > {
    const cleanSig = txSignature.trim();
    if (!/^[1-9A-HJ-NP-Za-km-z]{64,96}$/.test(cleanSig)) {
      return {
        ok: false,
        status: 400,
        code: "invalid_signature",
        message: "Provide a valid Solana transaction signature.",
      };
    }

    const row = this.db
      .prepare(
        `SELECT id, wallet, tier, amount_atomic, memo, treasury, usdc_mint, status, expires_at
         FROM billing_intents WHERE id = ?`,
      )
      .get(intentId) as
      | {
          id: string;
          wallet: string;
          tier: "pro" | "institutional";
          amount_atomic: number;
          memo: string;
          treasury: string;
          usdc_mint: string;
          status: string;
          expires_at: number;
        }
      | undefined;

    if (!row || row.wallet !== wallet) {
      return {
        ok: false,
        status: 404,
        code: "intent_not_found",
        message: "Checkout intent not found for this wallet.",
      };
    }
    if (row.status !== "pending") {
      return {
        ok: false,
        status: 409,
        code: "intent_not_pending",
        message: `Checkout intent is already ${row.status}.`,
      };
    }
    if (row.expires_at <= nowMs) {
      return {
        ok: false,
        status: 410,
        code: "intent_expired",
        message: "Checkout intent expired; generate a new checkout intent.",
      };
    }

    const replayRow = this.db
      .prepare("SELECT id FROM billing_intents WHERE tx_signature = ?")
      .get(cleanSig);
    if (replayRow) {
      return {
        ok: false,
        status: 409,
        code: "tx_already_redeemed",
        message: "Transaction signature was already redeemed.",
      };
    }

    const verifyResult = await verifier({
      signature: cleanSig,
      expectedSender: wallet,
      treasury: row.treasury,
      usdcMint: row.usdc_mint,
      amountAtomic: row.amount_atomic,
      expectedMemo: row.memo,
    });
    if (!verifyResult.ok) {
      return {
        ok: false,
        status: 402,
        code: verifyResult.code,
        message: verifyResult.message,
      };
    }

    const spec = API_TIERS[row.tier];
    const expiresAtMs = nowMs + (spec.durationDays ?? 30) * 86_400_000;

    this.db.exec("BEGIN IMMEDIATE");
    try {
      const claim = this.db
        .prepare(
          `UPDATE billing_intents
           SET status = 'confirmed', tx_signature = ?, confirmed_at = ?
           WHERE id = ? AND status = 'pending'`,
        )
        .run(cleanSig, nowMs, row.id);
      if (claim.changes !== 1) {
        this.db.exec("ROLLBACK");
        return {
          ok: false,
          status: 409,
          code: "intent_race",
          message: "Checkout intent was confirmed concurrently.",
        };
      }

      this.db
        .prepare(
          `INSERT INTO wallet_plans (wallet, tier, expires_at, trial_used, updated_at)
           VALUES (?, ?, ?, 1, ?)
           ON CONFLICT(wallet) DO UPDATE SET
             tier = excluded.tier,
             expires_at = excluded.expires_at,
             updated_at = excluded.updated_at`,
        )
        .run(wallet, spec.id, expiresAtMs, nowMs);

      this.db
        .prepare(
          `UPDATE api_keys SET tier = ?, rpm_limit = ?, monthly_quota = ?, expires_at = ?
           WHERE wallet = ? AND revoked_at IS NULL`,
        )
        .run(spec.id, spec.rpmLimit, spec.monthlyQuota, expiresAtMs, wallet);
      this.db.exec("COMMIT");
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }

    const activeKeys = this.listKeys(wallet, nowMs).filter(
      (k) => k.revokedAt === null,
    );
    const issuedKey =
      activeKeys.length === 0
        ? this.createApiKey(wallet, `${spec.name} Key`, nowMs)
        : null;

    const updatedIntent = this.listIntents(wallet).find((i) => i.id === row.id)!;
    return {
      ok: true,
      data: {
        intent: updatedIntent,
        plan: { tier: spec.id, expiresAt: new Date(expiresAtMs).toISOString() },
        issuedKey: issuedKey && issuedKey.ok ? issuedKey.data : null,
      },
    };
  }

  getPublicStats(nowMs = Date.now()): BillingPublicStats {
    const bucket = monthBucket(nowMs);
    const totalIssuedKeys = (
      this.db
        .prepare("SELECT COUNT(*) AS cnt FROM api_keys WHERE revoked_at IS NULL")
        .get() as { cnt: number }
    ).cnt;
    const activeTrialWallets = (
      this.db
        .prepare(
          "SELECT COUNT(*) AS cnt FROM wallet_plans WHERE tier = 'pro_trial' AND (expires_at IS NULL OR expires_at > ?)",
        )
        .get(nowMs) as { cnt: number }
    ).cnt;
    const confirmedPaidPasses = (
      this.db
        .prepare(
          "SELECT COUNT(*) AS cnt FROM billing_intents WHERE status = 'confirmed'",
        )
        .get() as { cnt: number }
    ).cnt;
    const totalMeteredRequests =
      (
        this.db
          .prepare(
            "SELECT COALESCE(SUM(month_usage), 0) AS total FROM api_keys WHERE month_key = ?",
          )
          .get(bucket) as { total: number }
      ).total ?? 0;

    return {
      totalIssuedKeys,
      activeTrialWallets,
      confirmedPaidPasses,
      totalMeteredRequests,
    };
  }
}

const globalForKeystore = globalThis as unknown as {
  __houseBillingKeystore?: HouseBillingKeystore;
};

export function getBillingKeystore(): HouseBillingKeystore {
  if (!globalForKeystore.__houseBillingKeystore) {
    globalForKeystore.__houseBillingKeystore = new HouseBillingKeystore();
  }
  return globalForKeystore.__houseBillingKeystore;
}
