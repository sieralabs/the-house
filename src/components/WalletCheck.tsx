"use client";

import { useState } from "react";
import type { WalletCheckResponse } from "@/lib/contracts";
import { isValidSolanaAddress } from "@/lib/wallet";

const FIXTURE_ADDRESS = "11111111111111111111111111111111";

function sourceLabel(source: WalletCheckResponse["snapshot"]["source"]) {
  return source === "fixture" ? "Fixture demo" : "CoinGecko snapshot";
}

function formatUsd(value: number | null) {
  return value === null ? "Unavailable" : `${value < 0 ? "−" : ""}$${Math.abs(value).toLocaleString()}`;
}

export function WalletCheck() {
  const [address, setAddress] = useState("");
  const [result, setResult] = useState<WalletCheckResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  async function checkWallet(nextAddress = address) {
    setError("");
    setResult(null);
    setCopied(false);
    if (!isValidSolanaAddress(nextAddress)) {
      setError("Enter a canonical Solana address (base58, 32 bytes). No transaction is signed.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/wallet/check", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ address: nextAddress }),
      });
      const payload = await response.json() as WalletCheckResponse | { error?: string };
      if (!response.ok || !("ok" in payload)) {
        setError("error" in payload ? payload.error ?? "Wallet check failed." : "Wallet check failed.");
        return;
      }
      setAddress(nextAddress);
      setResult(payload);
    } catch {
      setError("The wallet evidence route is unavailable. Try again.");
    } finally {
      setLoading(false);
    }
  }

  async function shareResult() {
    if (!result) return;
    const verdict = result.verdict === "qualified-exit-liquidity" ? "qualified as exit liquidity" : result.verdict.replaceAll("-", " ");
    const text = `The House: ${address.slice(0, 4)}…${address.slice(-4)} ${verdict}. Snapshot ${result.snapshot.analysisWindow}.`;
    if (navigator.share) await navigator.share({ title: "The House wallet result", text });
    else {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    }
  }

  return (
    <section className="wallet-panel" aria-labelledby="wallet-heading">
      <div className="section-heading">
        <p className="eyebrow">Read-only wallet check</p>
        <h2 id="wallet-heading">Were you their exit liquidity?</h2>
        <p>Paste a Solana address to inspect the read-only snapshot. The House never requests a transaction, signature, or private key.</p>
      </div>
      <div className="wallet-form">
        <label htmlFor="wallet-address">Solana address</label>
        <input id="wallet-address" value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Paste a Solana address" autoComplete="off" />
        <div className="wallet-actions">
          <button type="button" onClick={() => void checkWallet()} disabled={loading}>{loading ? "Checking…" : "Check wallet"}</button>
          <button className="secondary" type="button" onClick={() => { setAddress(FIXTURE_ADDRESS); void checkWallet(FIXTURE_ADDRESS); }} disabled={loading}>Use fixture address</button>
        </div>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {result && <div className={`result-card result-${result.verdict}`} aria-live="polite">
        <div className="result-topline"><span className="result-kicker">Snapshot result</span><span className="provenance">{sourceLabel(result.snapshot.source)}</span></div>
        <h3>{result.verdict === "qualified-exit-liquidity" ? "Qualified exit-liquidity pattern" : result.verdict === "insufficient-data" ? "Insufficient data" : "Not qualified"}</h3>
        <p>{result.reason}</p>
        {result.evidence && <div className="evidence-list">{result.evidence.observations.map((observation) => <div className="evidence-row" key={observation.tokenId}><strong>{observation.tokenSymbol}</strong><span>Your PnL {formatUsd(observation.userPnlUsd)}</span><span>Repeat winner {formatUsd(observation.repeatWinnerPnlUsd)}</span></div>)}</div>}
        <div className="result-meta"><span>{result.snapshot.analysisWindow}</span><span>{result.evidence?.pnlMethod ?? "Evidence is not present in this snapshot."}</span></div>
        <button className="share-button" type="button" onClick={() => void shareResult()}>{copied ? "Copied result" : "Share result card"}</button>
      </div>}
    </section>
  );
}
