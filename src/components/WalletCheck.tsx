"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { WalletCheckResponse } from "@/lib/contracts";
import {
  connectReadOnlyWallet,
  createShareResultPayload,
  isValidSolanaAddress,
  type ReadOnlyWalletProvider,
  type WalletProviderName,
} from "@/lib/wallet";
import { sanitizeDisplayText } from "@/lib/sanitize";
import { formatRealizedUsd } from "@/lib/format";

declare global {
  interface Window {
    phantom?: { solana?: ReadOnlyWalletProvider };
    solflare?: ReadOnlyWalletProvider;
  }
}

function sourceLabel(source: WalletCheckResponse["snapshot"]["source"]) {
  return source === "fixture" ? "Fixture demo" : "CoinGecko snapshot";
}

function formatUsd(value: number | null) {
  return formatRealizedUsd(value, "Unavailable");
}

function shortAddr(address: string) {
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

export function WalletCheck({
  sampleAddresses = [],
}: {
  sampleAddresses?: string[];
}) {
  const [address, setAddress] = useState("");
  const [checkedAddress, setCheckedAddress] = useState("");
  const [result, setResult] = useState<WalletCheckResponse | null>(null);
  const [error, setError] = useState("");
  const [shareError, setShareError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [connecting, setConnecting] = useState<WalletProviderName | null>(null);
  const requestSeqRef = useRef(0);

  const checkWallet = useCallback(async (nextAddress?: string) => {
    const requestId = ++requestSeqRef.current;
    setError("");
    setShareError("");
    setResult(null);
    setCopied(false);
    const candidate = (nextAddress ?? address).trim();
    if (!isValidSolanaAddress(candidate)) {
      setLoading(false);
      setError("Enter a canonical Solana address (base58, 32 bytes). No transaction is signed.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/wallet/check", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ address: candidate }),
      });
      const payload = (await response.json()) as WalletCheckResponse | { error?: string };
      if (requestId !== requestSeqRef.current) return;
      if (!response.ok || !("ok" in payload)) {
        setError("error" in payload ? payload.error ?? "Wallet check failed." : "Wallet check failed.");
        return;
      }
      setAddress(candidate);
      setCheckedAddress(candidate);
      setResult(payload);
    } catch {
      if (requestId !== requestSeqRef.current) return;
      setError("The wallet evidence route is unavailable. Try again.");
    } finally {
      if (requestId === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [address]);

  useEffect(() => {
    function onPrefill(event: Event) {
      const custom = event as CustomEvent<{ address?: string }>;
      const target = custom.detail?.address?.trim();
      if (target) {
        setAddress(target);
        void checkWallet(target);
      }
    }
    window.addEventListener("house:prefill-wallet", onPrefill);
    return () => window.removeEventListener("house:prefill-wallet", onPrefill);
  }, [checkWallet]);

  async function shareResult() {
    if (!result) return;
    const payload = createShareResultPayload(
      checkedAddress,
      result.verdict,
      result.snapshot.analysisWindow,
    );
    setShareError("");
    try {
      if (navigator.share) {
        try {
          await navigator.share({
            title: payload.title,
            text: payload.text,
            url: payload.path,
          });
          return;
        } catch (err) {
          if (err instanceof DOMException && err.name === "AbortError") return;
        }
      }
      const copyText = `${payload.text} ${new URL(payload.path, window.location.origin).toString()}`;
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(copyText);
        setCopied(true);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = copyText;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        const copiedFallback = document.execCommand("copy");
        textarea.remove();
        if (copiedFallback) setCopied(true);
        else setShareError("Sharing is unavailable in this browser. Copy the result text manually.");
      }
    } catch {
      setShareError("Sharing was canceled or blocked. Copy the result text manually.");
    }
  }

  async function connectWallet(providerName: WalletProviderName) {
    setError("");
    setShareError("");
    setConnecting(providerName);
    try {
      const provider =
        providerName === "phantom" ? window.phantom?.solana : window.solflare;
      if (!provider) {
        throw new Error(
          `${providerName === "phantom" ? "Phantom" : "Solflare"} was not detected. Paste an address instead.`,
        );
      }
      const challengeResponse = await fetch("/api/wallet/sign-in", { cache: "no-store" });
      const challenge = (await challengeResponse.json()) as {
        nonce?: string;
        error?: string;
      };
      if (!challengeResponse.ok || !challenge.nonce) {
        throw new Error(challenge.error ?? "Read-only sign-in is unavailable.");
      }
      const signed = await connectReadOnlyWallet(providerName, provider, challenge.nonce);
      const verificationResponse = await fetch("/api/wallet/sign-in", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(signed),
      });
      const verification = (await verificationResponse.json()) as {
        address?: string;
        error?: string;
      };
      if (!verificationResponse.ok || !verification.address) {
        throw new Error(
          verification.error ?? "Read-only signature verification failed.",
        );
      }
      await checkWallet(verification.address);
    } catch (connectError) {
      setError(
        connectError instanceof Error
          ? connectError.message
          : "Read-only wallet sign-in failed. Paste an address instead.",
      );
    } finally {
      setConnecting(null);
    }
  }

  return (
    <section className="wallet-panel" aria-labelledby="wallet-heading" aria-busy={loading}>
      <div className="section-heading">
        <div>
          <p className="eyebrow">Read-only wallet check</p>
          <h2 id="wallet-heading">Were you their exit liquidity?</h2>
          <p>
            Paste an address for a signature-free read-only lookup. Optional Connect buttons use
            signMessage only; they never request a transaction or private key.
          </p>
        </div>
      </div>

      <div className="wallet-form">
        <label htmlFor="wallet-address">Solana address</label>
        <input
          id="wallet-address"
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          placeholder="Paste a Solana address"
          autoComplete="off"
          aria-describedby={error ? "wallet-error" : undefined}
        />

        {sampleAddresses.length > 0 && (
          <div className="wallet-samples">
            <span className="sponsors-label">Try snapshot wallet:</span>
            {sampleAddresses.slice(0, 3).map((sample) => (
              <button
                key={sample}
                type="button"
                className="wallet-sample-chip"
                onClick={() => {
                  setAddress(sample);
                  void checkWallet(sample);
                }}
              >
                {shortAddr(sample)}
              </button>
            ))}
          </div>
        )}

        <div className="wallet-actions">
          <button
            className="secondary"
            type="button"
            onClick={() => void connectWallet("phantom")}
            disabled={loading || connecting !== null}
          >
            {connecting === "phantom" ? "Connecting…" : "Connect Phantom"}
          </button>
          <button
            className="secondary"
            type="button"
            onClick={() => void connectWallet("solflare")}
            disabled={loading || connecting !== null}
          >
            {connecting === "solflare" ? "Connecting…" : "Connect Solflare"}
          </button>
          <button
            className="ember-btn"
            type="button"
            onClick={() => void checkWallet()}
            disabled={loading}
          >
            {loading ? "Checking…" : "Check wallet"}
          </button>
        </div>
      </div>

      {error && (
        <p className="form-error" id="wallet-error" role="alert">
          {error}
        </p>
      )}

      {result && (
        <div className={`result-card result-${result.verdict}`} aria-live="polite">
          <div className="result-topline">
            <span className="result-kicker">Snapshot result</span>
            <span className="provenance">{sourceLabel(result.snapshot.source)}</span>
          </div>
          <h3>
            {result.verdict === "qualified-exit-liquidity"
              ? "Qualified exit-liquidity pattern"
              : result.verdict === "insufficient-data"
                ? result.summary?.watchlistRank
                  ? `Watchlist #${result.summary.watchlistRank} · Qualified repeat winner`
                  : result.summary?.snapshotRank
                    ? "Observed top-trader wallet"
                    : "Insufficient data"
                : "Not qualified"}
          </h3>
          <p>
            {result.verdict === "insufficient-data" && result.summary?.watchlistRank ? (
              <>
                Ranked <strong>#{result.summary.watchlistRank}</strong> on the
                N ≥ 3 watchlist across {result.summary.tokenCount} tokens with{" "}
                {formatUsd(result.summary.realizedPnlUsd)} observed realized PnL
                {result.summary.snapshotRank
                  ? ` (raw rank #${result.summary.snapshotRank.toLocaleString("en-US")} of ${result.summary.totalWallets.toLocaleString("en-US")})`
                  : ""}
                . Counterparty user-loss pairing is not recorded in CoinGecko
                aggregate rows.
              </>
            ) : (
              result.reason
            )}
          </p>

          {result.evidence && (
            <div className="evidence-list">
              {result.evidence.observations.map((observation) => (
                <div className="evidence-row" key={observation.tokenId}>
                  <strong>{sanitizeDisplayText(observation.tokenSymbol)}</strong>
                  {observation.userPnlUsd !== null && (
                    <span>Your PnL {formatUsd(observation.userPnlUsd)}</span>
                  )}
                  <span>Observed wallet PnL {formatUsd(observation.repeatWinnerPnlUsd)}</span>
                </div>
              ))}
            </div>
          )}

          <div className="result-meta">
            <span>{result.snapshot.analysisWindow}</span>
            <span>
              {result.evidence?.pnlMethod ?? "Evidence is not present in this snapshot."}
            </span>
          </div>

          {shareError && (
            <p className="form-error" role="alert">
              {shareError}
            </p>
          )}

          <div className="wallet-result-actions">
            {checkedAddress && (
              <Link
                className="secondary wallet-detail-link"
                href={`/wallet/${encodeURIComponent(checkedAddress)}`}
              >
                Open full wallet &amp; live RPC win rate →
              </Link>
            )}
            {result.verdict !== "insufficient-data" && (
              <button
                className="share-button"
                type="button"
                onClick={() => void shareResult()}
              >
                {copied ? "Copied result" : "Share result card"}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
