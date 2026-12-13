"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";

interface BillingStats {
  totalIssuedKeys: number;
  activeTrialWallets: number;
  confirmedPaidPasses: number;
  totalMeteredRequests: number;
}

interface ApiKeySummary {
  id: string;
  keyPrefix: string;
  label: string;
  tier: "explorer" | "pro_trial" | "pro" | "institutional";
  rpmLimit: number;
  monthlyQuota: number;
  monthUsage: number;
  createdAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
}

interface BillingIntent {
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

interface InjectedSolanaWallet {
  publicKey?: { toBase58(): string };
  connect(): Promise<{ publicKey?: { toBase58(): string } }>;
  signMessage?(
    msg: Uint8Array,
    display?: string,
  ): Promise<{ signature: Uint8Array } | Uint8Array>;
  signAndSendTransaction?(
    tx: Transaction,
  ): Promise<{ signature: string } | string>;
}

function getInjectedWallet(
  choice: "phantom" | "solflare",
): InjectedSolanaWallet | undefined {
  const win = window as unknown as {
    phantom?: { solana?: InjectedSolanaWallet };
    solflare?: InjectedSolanaWallet;
  };
  return choice === "phantom" ? win.phantom?.solana : win.solflare;
}

const BASE58_ALPHABET =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const MEMO_PROGRAM_ID = new PublicKey(
  "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr",
);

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

function shortAddr(addr: string): string {
  return `${addr.slice(0, 6)}…${addr.slice(-5)}`;
}

const PLAN_LABELS: Record<"explorer" | "pro_trial" | "pro" | "institutional", string> = {
  explorer: "Free Explorer",
  pro_trial: "14-Day Pro Trial",
  pro: "Pro API",
  institutional: "Institutional",
};

const COMPACT_ACCESS_TIERS: ReadonlyArray<{
  id: "explorer" | "trial" | "pro" | "institutional";
  name: string;
  price: string;
  rate: string;
}> = [
  { id: "explorer", name: "Free Explorer", price: "0 USDC / free", rate: "30 RPM · 10,000 / mo" },
  { id: "trial", name: "Pro Trial (14d)", price: "0 USDC / 14d", rate: "300 RPM · 50,000 / mo" },
  { id: "pro", name: "Pro API", price: "10 USDC / mo", rate: "300 RPM · 100,000 / mo" },
  { id: "institutional", name: "Institutional", price: "50 USDC / mo", rate: "1,500 RPM · 2,000,000 / mo" },
];

export function BillingConsole({
  initialPlan = "explorer",
}: {
  initialPlan?: string;
}) {
  const normalizedInitialPlan =
    initialPlan === "trial" || initialPlan === "pro" || initialPlan === "institutional"
      ? initialPlan
      : "explorer";
  const [selectedPlan, setSelectedPlan] = useState<
    "explorer" | "trial" | "pro" | "institutional"
  >(normalizedInitialPlan);
  const [statusLoading, setStatusLoading] = useState(true);
  const [treasury, setTreasury] = useState("283KaftTNJVVi1SX8JzGhK61L6e5AiUGXvdzte4mafsK");
  const [usdcMint, setUsdcMint] = useState("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v");
  const [stats, setStats] = useState<BillingStats>({
    totalIssuedKeys: 0,
    activeTrialWallets: 0,
    confirmedPaidPasses: 0,
    totalMeteredRequests: 0,
  });

  const [authenticated, setAuthenticated] = useState(false);
  const [wallet, setWallet] = useState("");
  const [providerName, setProviderName] = useState<"phantom" | "solflare">("phantom");
  const [plan, setPlan] = useState<{
    tier: "explorer" | "pro_trial" | "pro" | "institutional";
    expiresAt: string | null;
    trialUsed: boolean;
  }>({ tier: "explorer", expiresAt: null, trialUsed: false });
  const [keys, setKeys] = useState<ApiKeySummary[]>([]);
  const [intents, setIntents] = useState<BillingIntent[]>([]);
  const [newlyIssuedKey, setNewlyIssuedKey] = useState("");
  const [copiedKey, setCopiedKey] = useState(false);

  const [keyLabel, setKeyLabel] = useState("My Research Key");
  const [activeIntent, setActiveIntent] = useState<BillingIntent | null>(null);
  const [manualTxSig, setManualTxSig] = useState("");
  const [busyAction, setBusyAction] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const authGenRef = useRef(0);

  const applyBillingSnapshot = useCallback(
    (payload: {
      statusData: {
        treasury: string;
        usdcMint: string;
        stats: BillingStats;
      } | null;
      sessData:
        | { authenticated: false }
        | {
            authenticated: true;
            wallet: string;
            plan: {
              tier: "explorer" | "pro_trial" | "pro" | "institutional";
              expiresAt: string | null;
              trialUsed: boolean;
            };
            keys: ApiKeySummary[];
            intents: BillingIntent[];
          }
        | null;
    }) => {
      if (payload.statusData) {
        setTreasury(payload.statusData.treasury);
        setUsdcMint(payload.statusData.usdcMint);
        setStats(payload.statusData.stats);
      }
      if (payload.sessData) {
        if (payload.sessData.authenticated) {
          setAuthenticated(true);
          setWallet(payload.sessData.wallet);
          setPlan(payload.sessData.plan);
          setKeys(payload.sessData.keys);
          setIntents(payload.sessData.intents);
          const pending =
            payload.sessData.intents.find((i) => i.status === "pending") ?? null;
          setActiveIntent(pending);
        } else {
          setAuthenticated(false);
          setWallet("");
        }
      }
      setStatusLoading(false);
    },
    [],
  );

  const loadBillingState = useCallback(async () => {
    try {
      const [statusRes, sessRes] = await Promise.all([
        fetch("/api/billing/status", { cache: "no-store" }),
        fetch("/api/billing/auth/session", { cache: "no-store" }),
      ]);
      const statusData = statusRes.ok
        ? ((await statusRes.json()) as {
            treasury: string;
            usdcMint: string;
            stats: BillingStats;
          })
        : null;
      const sessData = sessRes.ok ? await sessRes.json() : null;
      applyBillingSnapshot({ statusData, sessData });
    } catch {
      setStatusLoading(false);
    }
  }, [applyBillingSnapshot]);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      fetch("/api/billing/status", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null,
      ),
      fetch("/api/billing/auth/session", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null,
      ),
    ])
      .then(([statusData, sessData]) => {
        if (!cancelled) {
          applyBillingSnapshot({ statusData, sessData });
        }
      })
      .catch(() => {
        if (!cancelled) setStatusLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [applyBillingSnapshot]);

  async function signInWithWallet(choice: "phantom" | "solflare") {
    setError("");
    setNotice("");
    setBusyAction(`signin-${choice}`);
    try {
      const provider = getInjectedWallet(choice);
      if (!provider) {
        throw new Error(
          `${choice === "phantom" ? "Phantom" : "Solflare"} extension not detected in this browser.`,
        );
      }
      if (typeof provider.signMessage !== "function") {
        throw new Error("Connected wallet does not support SIWS signMessage.");
      }

      const connRes = await provider.connect();
      const pubkey =
        connRes?.publicKey?.toBase58() ?? provider.publicKey?.toBase58() ?? "";
      if (!pubkey) throw new Error("Unable to read public key from wallet.");

      const chRes = await fetch("/api/billing/auth/challenge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wallet: pubkey }),
      });
      const chJson = (await chRes.json()) as {
        nonce?: string;
        message?: string;
        error?: string;
      };
      if (!chRes.ok || !chJson.nonce || !chJson.message) {
        throw new Error(chJson.error ?? "Failed to create sign-in challenge.");
      }

      const signed = await provider.signMessage(
        new TextEncoder().encode(chJson.message),
        "utf8",
      );
      const sigBytes = signed instanceof Uint8Array ? signed : signed.signature;
      const signatureBase58 = encodeBase58(sigBytes);

      const verifyRes = await fetch("/api/billing/auth/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          wallet: pubkey,
          nonce: chJson.nonce,
          signature: signatureBase58,
        }),
      });
      const verifyJson = (await verifyRes.json()) as { error?: string };
      if (!verifyRes.ok) {
        throw new Error(verifyJson.error ?? "Signature verification failed.");
      }

      setProviderName(choice);
      setNotice(`Authenticated via Ed25519 SIWS as ${shortAddr(pubkey)}.`);
      await loadBillingState();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Wallet sign-in canceled or failed.",
      );
    } finally {
      setBusyAction("");
    }
  }

  async function issueKey(activateTrial: boolean) {
    const gen = authGenRef.current;
    setError("");
    setNotice("");
    setNewlyIssuedKey("");
    setBusyAction(activateTrial ? "trial-key" : "free-key");
    try {
      const res = await fetch("/api/billing/keys", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          label: keyLabel || (activateTrial ? "Pro Trial Key" : "Explorer Key"),
          activateTrial,
        }),
      });
      const data = (await res.json()) as {
        rawKey?: string;
        error?: string;
      };
      if (gen !== authGenRef.current) return;
      if (!res.ok || !data.rawKey) {
        throw new Error(data.error ?? "Unable to issue API key.");
      }
      setNewlyIssuedKey(data.rawKey);
      window.dispatchEvent(
        new CustomEvent("house:set-api-key", { detail: { apiKey: data.rawKey } }),
      );
      setNotice(
        activateTrial
          ? "14-Day Pro Trial activated and API key issued (also loaded into Playground below)."
          : "Free Explorer API key issued (also loaded into Playground below).",
      );
      await loadBillingState();
    } catch (err) {
      if (gen !== authGenRef.current) return;
      setError(err instanceof Error ? err.message : "API key creation failed.");
    } finally {
      if (gen === authGenRef.current) setBusyAction("");
    }
  }

  async function revokeKey(id: string) {
    setError("");
    setBusyAction(`revoke-${id}`);
    try {
      const res = await fetch("/api/billing/keys", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) {
        const d = (await res.json()) as { error?: string };
        throw new Error(d.error ?? "Failed to revoke key.");
      }
      await loadBillingState();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Revoke failed.");
    } finally {
      setBusyAction("");
    }
  }

  async function startCheckoutIntent(tier: "pro" | "institutional") {
    setError("");
    setNotice("");
    setBusyAction(`intent-${tier}`);
    try {
      const res = await fetch("/api/billing/intent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tier }),
      });
      const data = (await res.json()) as {
        intent?: BillingIntent;
        error?: string;
      };
      if (!res.ok || !data.intent) {
        throw new Error(data.error ?? "Could not create checkout intent.");
      }
      setActiveIntent(data.intent);
      setNotice(
        `Checkout intent ready: send exactly ${data.intent.priceUsdc} USDC to treasury with memo ${data.intent.memo}.`,
      );
      await loadBillingState();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout intent failed.");
    } finally {
      setBusyAction("");
    }
  }

  async function confirmSignature(sig: string) {
    if (!activeIntent) return;
    const gen = authGenRef.current;
    setError("");
    setNotice("");
    setBusyAction("confirm-tx");
    try {
      const res = await fetch("/api/billing/confirm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          intentId: activeIntent.id,
          txSignature: sig.trim(),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        plan?: { tier: string; expiresAt: string };
        issuedKey?: { rawKey: string } | null;
      };
      if (gen !== authGenRef.current) return;
      if (!res.ok) {
        throw new Error(data.error ?? "On-chain confirmation failed.");
      }
      if (data.issuedKey?.rawKey) {
        setNewlyIssuedKey(data.issuedKey.rawKey);
        window.dispatchEvent(
          new CustomEvent("house:set-api-key", {
            detail: { apiKey: data.issuedKey.rawKey },
          }),
        );
      }
      setActiveIntent(null);
      setManualTxSig("");
      setNotice(
        `Confirmed on Solana Mainnet! Upgraded to ${data.plan?.tier.toUpperCase()} until ${data.plan?.expiresAt.slice(0, 10)}.`,
      );
      await loadBillingState();
    } catch (err) {
      if (gen !== authGenRef.current) return;
      setError(err instanceof Error ? err.message : "Confirmation failed.");
    } finally {
      if (gen === authGenRef.current) setBusyAction("");
    }
  }

  async function payWithConnectedWallet() {
    if (!activeIntent || !wallet) return;
    setError("");
    setNotice("");
    setBusyAction("wallet-pay");
    try {
      const provider =
        providerName === "phantom"
          ? getInjectedWallet("phantom")
          : getInjectedWallet("solflare") ?? getInjectedWallet("phantom");
      if (!provider || typeof provider.signAndSendTransaction !== "function") {
        throw new Error(
          "Connected wallet does not support signAndSendTransaction. Send USDC manually and paste signature below.",
        );
      }

      const bhRes = await fetch("/api/billing/blockhash", { cache: "no-store" });
      const bhJson = (await bhRes.json()) as {
        blockhash?: string;
        error?: string;
      };
      if (!bhRes.ok || !bhJson.blockhash) {
        throw new Error(bhJson.error ?? "Unable to get recent Mainnet blockhash.");
      }

      const ownerPk = new PublicKey(wallet);
      const treasuryPk = new PublicKey(activeIntent.treasury);
      const mintPk = new PublicKey(activeIntent.usdcMint);
      const senderAta = getAssociatedTokenAddressSync(mintPk, ownerPk);
      const treasuryAta = getAssociatedTokenAddressSync(
        mintPk,
        treasuryPk,
        true,
      );

      const tx = new Transaction({
        feePayer: ownerPk,
        recentBlockhash: bhJson.blockhash,
      });
      tx.add(
        createAssociatedTokenAccountIdempotentInstruction(
          ownerPk,
          treasuryAta,
          treasuryPk,
          mintPk,
          TOKEN_PROGRAM_ID,
        ),
        createTransferCheckedInstruction(
          senderAta,
          mintPk,
          treasuryAta,
          ownerPk,
          BigInt(activeIntent.amountAtomic),
          6,
          [],
          TOKEN_PROGRAM_ID,
        ),
        new TransactionInstruction({
          keys: [{ pubkey: ownerPk, isSigner: true, isWritable: false }],
          programId: MEMO_PROGRAM_ID,
          data: new TextEncoder().encode(activeIntent.memo) as unknown as Buffer,
        }),
      );

      const result = await provider.signAndSendTransaction(tx);
      const signature =
        typeof result === "string" ? result : result.signature;
      setManualTxSig(signature);
      setNotice("Transaction broadcast! Confirming Mainnet USDC receipt via Solana RPC…");
      await confirmSignature(signature);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "USDC wallet checkout canceled or failed.",
      );
    } finally {
      setBusyAction("");
    }
  }

  async function logout() {
    setError("");
    setNotice("");
    setBusyAction("logout");
    try {
      const res = await fetch("/api/billing/auth/logout", { method: "POST" });
      if (!res.ok) {
        throw new Error("Failed to sign out cleanly; please try again.");
      }
      authGenRef.current += 1;
      setAuthenticated(false);
      setWallet("");
      setKeys([]);
      setIntents([]);
      setActiveIntent(null);
      setNewlyIssuedKey("");
      window.dispatchEvent(new CustomEvent("house:clear-api-key"));
      setNotice("Signed out.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to sign out cleanly; please try again.",
      );
    } finally {
      setBusyAction("");
    }
  }

  const activeKeys = keys.filter((k) => !k.revokedAt);
  const selectedTierMeta =
    COMPACT_ACCESS_TIERS.find((tier) => tier.id === selectedPlan) ??
    COMPACT_ACCESS_TIERS[0];
  const nextGoalActionLabel =
    selectedPlan === "explorer"
      ? `Click "Create ${PLAN_LABELS[plan.tier]} Key" below`
      : selectedPlan === "trial"
        ? plan.trialUsed || plan.tier !== "explorer"
          ? `Click "Create ${PLAN_LABELS[plan.tier]} Key" below`
          : `Click "Start 14-Day Pro Trial Key (Free)" below`
        : selectedPlan === "institutional"
          ? `Click "Start 50 USDC Institutional Checkout →" below`
          : `Click "Start 10 USDC Pro Checkout →" below`;

  return (
    <section
      className="billing-console-section"
      id="console"
      aria-labelledby="billing-stats-title"
    >
      <div className="billing-stats-strip" id="billing-stats-title">
        <div className="billing-stat-chip">
          <span>Active keys</span>
          <strong>{stats.totalIssuedKeys.toLocaleString("en-US")}</strong>
        </div>
        <div className="billing-stat-chip">
          <span>14d trials</span>
          <strong>{stats.activeTrialWallets.toLocaleString("en-US")}</strong>
        </div>
        <div className="billing-stat-chip">
          <span>Paid passes</span>
          <strong>{stats.confirmedPaidPasses.toLocaleString("en-US")}</strong>
        </div>
        <div className="billing-stat-chip">
          <span>Metered calls</span>
          <strong>{stats.totalMeteredRequests.toLocaleString("en-US")}</strong>
        </div>
      </div>

      <div className="billing-panel">
        {statusLoading ? (
          <p className="rpc-subtitle">Loading API key &amp; Mainnet billing state…</p>
        ) : !authenticated ? (
          <div className="billing-portal-grid">
            <div className="billing-subcard">
              <div className="pricing-tier-top">
                <h2>Sign in with Solana Wallet</h2>
                <span className="tier-pill ember">{selectedPlan.toUpperCase()}</span>
              </div>
              <p className="rpc-subtitle">
                Sign a single-use Ed25519 challenge message off-chain to open your
                API Key workspace — zero gas fee, zero email, and zero token approval.
              </p>
              <div className="wallet-actions">
                <button
                  type="button"
                  className="ember-btn"
                  disabled={busyAction !== ""}
                  onClick={() => void signInWithWallet("solflare")}
                >
                  {busyAction === "signin-solflare"
                    ? "Signing in…"
                    : "Connect & Sign in with Solflare"}
                </button>
                <button
                  type="button"
                  className="secondary"
                  disabled={busyAction !== ""}
                  onClick={() => void signInWithWallet("phantom")}
                >
                  {busyAction === "signin-phantom"
                    ? "Signing in…"
                    : "Connect & Sign in with Phantom"}
                </button>
              </div>
            </div>

            <div className="billing-subcard">
              <h2>Access Tiers Overview</h2>
              <div className="billing-tier-grid" role="group" aria-label="Select access tier">
                {COMPACT_ACCESS_TIERS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selectedPlan === item.id}
                    className={`billing-tier-pill${selectedPlan === item.id ? " active" : ""}`}
                    onClick={() => setSelectedPlan(item.id)}
                  >
                    <div className="billing-tier-pill-head">
                      <strong>{item.name}</strong>
                      <span>{item.price}</span>
                    </div>
                    <small>{item.rate}</small>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="billing-authed-grid">
            <div className="billing-account-bar">
              <div className="billing-wallet-badge">
                <span className="live-dot" aria-hidden="true" />
                <code>{shortAddr(wallet)}</code>
                <span className="tier-pill ember">{PLAN_LABELS[plan.tier]}</span>
                {plan.expiresAt && (
                  <small>expires {plan.expiresAt.slice(0, 10)}</small>
                )}
                <small>
                  Goal: {selectedTierMeta.name} ({nextGoalActionLabel})
                </small>
              </div>
              <button
                type="button"
                className="secondary"
                disabled={busyAction !== ""}
                onClick={() => void logout()}
              >
                Disconnect
              </button>
            </div>

            <div className="billing-two-col">
              {/* Key issuance */}
              <div className="billing-subcard">
                <h3>Create &amp; Manage API Keys</h3>
                <p className="rpc-subtitle">
                  Create a live <code>th_live_…</code> API key for SDK, MCP, or REST calls.
                  Your key is auto-loaded into the Playground below.
                </p>
                <div className="billing-key-form">
                  <input
                    type="text"
                    value={keyLabel}
                    onChange={(e) => setKeyLabel(e.target.value)}
                    placeholder="Key label (e.g. Trading Bot)"
                    aria-label="API key label"
                  />
                  <button
                    type="button"
                    className={
                      selectedPlan === "explorer" ||
                      (selectedPlan === "trial" && (plan.trialUsed || plan.tier !== "explorer"))
                        ? "ember-btn"
                        : "secondary"
                    }
                    disabled={busyAction !== ""}
                    onClick={() => void issueKey(false)}
                  >
                    {busyAction === "free-key"
                      ? "Creating…"
                      : `Create ${PLAN_LABELS[plan.tier]} Key`}
                  </button>
                  {!plan.trialUsed && plan.tier === "explorer" && (
                    <button
                      type="button"
                      className={selectedPlan === "trial" ? "ember-btn" : "secondary"}
                      disabled={busyAction !== ""}
                      onClick={() => void issueKey(true)}
                    >
                      {busyAction === "trial-key"
                        ? "Activating…"
                        : "Start 14-Day Pro Trial Key (Free)"}
                    </button>
                  )}
                </div>

                {newlyIssuedKey && (
                  <div className="billing-secret-box" role="status">
                    <div>
                      <small>Copy now — displayed once (loaded into Playground below):</small>
                      <code>{newlyIssuedKey}</code>
                    </div>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => {
                        void navigator.clipboard?.writeText(newlyIssuedKey);
                        setCopiedKey(true);
                        window.setTimeout(() => setCopiedKey(false), 1800);
                      }}
                    >
                      {copiedKey ? "Copied ✓" : "Copy key"}
                    </button>
                  </div>
                )}

                {activeKeys.length > 0 && (
                  <div className="billing-key-list">
                    {activeKeys.map((k) => (
                      <div className="billing-key-row" key={k.id}>
                        <div>
                          <strong>{k.label}</strong>{" "}
                          <code>{k.keyPrefix}…</code>
                          <small>
                            {PLAN_LABELS[k.tier]} · {k.rpmLimit} req/min ·{" "}
                            {k.monthUsage.toLocaleString("en-US")}/
                            {k.monthlyQuota.toLocaleString("en-US")} calls this month
                          </small>
                        </div>
                        <button
                          type="button"
                          className="secondary"
                          disabled={busyAction !== ""}
                          onClick={() => void revokeKey(k.id)}
                        >
                          Revoke
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Mainnet USDC checkout */}
              <div className="billing-subcard">
                <h3>Mainnet SPL USDC Upgrade</h3>
                <p className="rpc-subtitle">
                  Creates an intent-bound Mainnet USDC transfer (mint{" "}
                  <code>{shortAddr(usdcMint)}</code>) to treasury{" "}
                  <code>{shortAddr(treasury)}</code> and verifies it on-chain via
                  Solana RPC before upgrading active keys.
                </p>
                <div className="wallet-actions">
                  <button
                    type="button"
                    className={selectedPlan === "institutional" ? "secondary" : "ember-btn"}
                    disabled={busyAction !== ""}
                    onClick={() => void startCheckoutIntent("pro")}
                  >
                    {busyAction === "intent-pro"
                      ? "Starting…"
                      : "Start 10 USDC Pro Checkout →"}
                  </button>
                  <button
                    type="button"
                    className={selectedPlan === "institutional" ? "ember-btn" : "secondary"}
                    disabled={busyAction !== ""}
                    onClick={() => void startCheckoutIntent("institutional")}
                  >
                    {busyAction === "intent-institutional"
                      ? "Starting…"
                      : "Start 50 USDC Institutional Checkout →"}
                  </button>
                </div>

                {activeIntent && (
                  <div className="billing-intent-box">
                    <div className="billing-intent-meta">
                      <span>
                        Amount: <strong>{activeIntent.priceUsdc} USDC</strong>
                      </span>
                      <span>
                        Memo: <code>{activeIntent.memo}</code>
                      </span>
                      <span>
                        Treasury ATA: <code>{activeIntent.treasuryUsdcAta}</code>
                      </span>
                    </div>
                    <div className="billing-confirm-row">
                      <button
                        type="button"
                        className="ember-btn"
                        disabled={busyAction !== ""}
                        onClick={() => void payWithConnectedWallet()}
                      >
                        {busyAction === "wallet-pay"
                          ? "Sending USDC…"
                          : `Send ${activeIntent.priceUsdc} USDC with Wallet →`}
                      </button>
                      <button
                        type="button"
                        className="secondary"
                        disabled={busyAction !== ""}
                        onClick={() => {
                          setActiveIntent(null);
                          setManualTxSig("");
                          setError("");
                          setNotice("Dismissed pending checkout.");
                        }}
                      >
                        Dismiss
                      </button>
                    </div>
                    <div className="billing-confirm-row">
                      <input
                        type="text"
                        value={manualTxSig}
                        onChange={(e) => setManualTxSig(e.target.value)}
                        placeholder="Or paste confirmed Mainnet tx signature…"
                        aria-label="Mainnet transaction signature"
                      />
                      <button
                        type="button"
                        className="secondary"
                        disabled={busyAction !== "" || !manualTxSig.trim()}
                        onClick={() => void confirmSignature(manualTxSig)}
                      >
                        {busyAction === "confirm-tx" ? "Verifying…" : "Verify Tx"}
                      </button>
                    </div>
                  </div>
                )}

                {intents.some((i) => i.status === "confirmed") && (
                  <div className="billing-receipts">
                    {intents
                      .filter((i) => i.status === "confirmed")
                      .map((i) => (
                        <div className="billing-key-row" key={i.id}>
                          <span>
                            Confirmed {PLAN_LABELS[i.tier]} ({i.priceUsdc} USDC) ·{" "}
                            <code>{i.memo}</code>
                          </span>
                          {i.txSignature && (
                            <a
                              href={`https://solscan.io/tx/${encodeURIComponent(i.txSignature)}`}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="text-action"
                            >
                              Solscan ↗
                            </a>
                          )}
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="billing-notice" role="status">
            {notice}
          </p>
        )}
      </div>
    </section>
  );
}
