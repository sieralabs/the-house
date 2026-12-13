"use client";

import Link from "next/link";
import { useState } from "react";
import type { RpcClosedPosition, WalletRpcReport } from "@/lib/server/helius-wallet";
import { TokenAvatar } from "@/components/TokenAvatar";
import { sanitizeDisplayText } from "@/lib/sanitize";
import { formatExactUsd } from "@/lib/format";

function shortAddr(addr: string) {
  return `${addr.slice(0, 4)}…${addr.slice(-4)}`;
}

function formatSolDelta(sol: number): string {
  const abs = Math.abs(sol);
  const sign = sol > 0 ? "+" : sol < 0 ? "−" : "";
  if (abs === 0) return "0 SOL";
  if (abs < 0.01) return `${sign}${abs.toFixed(4)} SOL`;
  if (abs < 10) return `${sign}${abs.toFixed(3)} SOL`;
  return `${sign}${abs.toFixed(2)} SOL`;
}

function formatPositionFlow(pos: RpcClosedPosition): string {
  const hasStable = Math.abs(pos.netStableUsd) >= 0.05;
  const hasSignificantSol = pos.hadSolLeg || Math.abs(pos.netSol) >= 0.02;
  if (!hasStable) return formatSolDelta(pos.netSol);
  if (!hasSignificantSol) return formatExactUsd(pos.netStableUsd);
  return `${formatSolDelta(pos.netSol)} · ${formatExactUsd(pos.netStableUsd)}`;
}

export function WalletRpcPanel({ address }: { address: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<WalletRpcReport | null>(null);

  async function runRpcCheck() {
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/wallet/rpc", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ address }),
      });
      const payload = (await response.json()) as WalletRpcReport | { error?: string };
      if (!response.ok || !("ok" in payload)) {
        setError(
          "error" in payload && payload.error
            ? payload.error
            : "Live RPC check failed.",
        );
        return;
      }
      setReport(payload);
    } catch {
      setError("Solana RPC check failed. Try again shortly.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rpc-panel" aria-labelledby="rpc-panel-title" aria-busy={loading}>
      <div className="rpc-head">
        <div>
          <p className="eyebrow">On-demand RPC verification</p>
          <h2 id="rpc-panel-title">Live Solana swap win rate</h2>
          <p className="rpc-subtitle">
            Fetched only when clicked — inspects recent on-chain token round-trips and
            SOL balance via Solana RPC (Helius), complementing the CoinGecko 30d
            discovery snapshot.
          </p>
        </div>

        <button
          type="button"
          className={report ? "secondary" : "ember-btn"}
          onClick={() => void runRpcCheck()}
          disabled={loading}
        >
          {loading
            ? "Scanning RPC…"
            : report
              ? "Refresh RPC check"
              : "Check live RPC win rate →"}
        </button>
      </div>

      {loading && (
        <div className="rpc-loading" role="status">
          <span className="rpc-spinner" aria-hidden="true" />
          <div>
            <strong>Checking on-chain swaps for {shortAddr(address)}…</strong>
            <p>
              Fetching live SOL balance, token accounts, and up to 200 recent Solana
              transactions.
            </p>
          </div>
        </div>
      )}

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {report && !loading && (
        <div className="rpc-results">
          {report.classifiedRoundTrips > 0 && report.classifiedRoundTrips < 5 && (
            <div className="rpc-sample-note" role="note">
              <strong>Small RPC sample (n = {report.classifiedRoundTrips}):</strong>{" "}
              Only {report.classifiedRoundTrips} closed swap
              {report.classifiedRoundTrips === 1 ? "" : "s"} completed within the
              last {report.txScanned} transactions ({report.windowHours}h). Treat{" "}
              {report.sampledWinRatePercent}% as directional only, not proof of a
              long-run win rate.
            </div>
          )}
          <div className="rpc-kpi-grid">
            <article className="rpc-kpi">
              <span>Sampled win rate</span>
              <strong>
                {report.sampledWinRatePercent !== null
                  ? `${report.sampledWinRatePercent}%`
                  : report.closedRoundTrips > 0
                    ? "Mixed currency"
                    : "No closed swaps"}
              </strong>
              <small>
                {report.classifiedRoundTrips > 0
                  ? `${report.winningRoundTrips} wins / ${report.classifiedRoundTrips} classified${
                      report.classifiedRoundTrips < 5
                        ? " · Small sample (directional only)"
                        : " · Multi-swap sample"
                    }`
                  : report.closedRoundTrips > 0
                    ? `${report.closedRoundTrips} closed mixed-currency swap${report.closedRoundTrips === 1 ? "" : "s"}`
                    : "Zero completed buy→sell round-trips in sample"}
              </small>
            </article>

            <article className="rpc-kpi">
              {Math.abs(report.totalClosedNetSol) < 0.001 &&
              Math.abs(report.totalClosedNetStableUsd) >= 0.05 ? (
                <>
                  <span>Closed swap net USD</span>
                  <strong
                    className={
                      report.totalClosedNetStableUsd > 0
                        ? "positive"
                        : report.totalClosedNetStableUsd < 0
                          ? "negative"
                          : undefined
                    }
                  >
                    {formatExactUsd(report.totalClosedNetStableUsd)}
                  </strong>
                  <small>Stablecoin-settled swaps · 0 SOL leg</small>
                </>
              ) : (
                <>
                  <span>Closed swap net SOL</span>
                  <strong
                    className={
                      report.totalClosedNetSol > 0
                        ? "positive"
                        : report.totalClosedNetSol < 0
                          ? "negative"
                          : undefined
                    }
                  >
                    {formatSolDelta(report.totalClosedNetSol)}
                  </strong>
                  <small>
                    {Math.abs(report.totalClosedNetStableUsd) >= 0.05
                      ? `USDC/USDT net: ${formatExactUsd(report.totalClosedNetStableUsd)}`
                      : "Across completed sample trades"}
                  </small>
                </>
              )}
            </article>

            <article className="rpc-kpi">
              <span>Live SOL balance</span>
              <strong>{report.solBalance.toFixed(3)} SOL</strong>
              <small>
                {report.activeTokenCount !== null
                  ? `${report.activeTokenCount.toLocaleString("en-US")} active token mints held`
                  : "Active token count unavailable"}
              </small>
            </article>

            <article className="rpc-kpi">
              <span>RPC sample window</span>
              <strong>{report.txScanned} txs</strong>
              <small>
                {report.windowHours > 0
                  ? `Spans last ${report.windowHours}h`
                  : "Minimal history"}
                {report.cached ? " · cached 5m" : ""}
              </small>
            </article>
          </div>

          {report.positions.length > 0 ? (
            <div className="rpc-pos-block">
              <div className="rpc-pos-header">
                <h3>Closed token round-trips (recent RPC sample)</h3>
                <span>SOL / USDC net flow per token</span>
              </div>
              <div className="evidence-list">
                {report.positions.map((pos, idx) => {
                  const safeSymbol = sanitizeDisplayText(pos.symbol, "TOKEN");
                  const flowText = formatPositionFlow(pos);
                  return (
                    <div className="evidence-row rpc-pos-row" key={`${pos.mint}-${idx}`}>
                      <span className="evidence-token-cell">
                        <TokenAvatar
                          symbol={safeSymbol}
                          logoUrl={pos.logoUrl}
                          index={idx}
                          size="sm"
                        />
                        <div className="rpc-pos-title">
                          <strong>
                            {pos.inSnapshot ? (
                              <Link href={`/token/${encodeURIComponent(pos.mint)}`}>
                                {safeSymbol}
                              </Link>
                            ) : (
                              <a
                                href={`https://solscan.io/token/${encodeURIComponent(pos.mint)}`}
                                target="_blank"
                                rel="noreferrer noopener"
                              >
                                {safeSymbol}
                              </a>
                            )}
                          </strong>
                          <small>
                            {pos.buys} buy{pos.buys === 1 ? "" : "s"} · {pos.sells} sell
                            {pos.sells === 1 ? "" : "s"}
                          </small>
                        </div>
                      </span>

                      <div className="rpc-pos-outcome">
                        <span
                          className={
                            pos.won === true
                              ? "positive"
                              : pos.won === false
                                ? "negative"
                                : undefined
                          }
                        >
                          {flowText}
                        </span>
                        <span
                          className={`rpc-badge ${
                            pos.won === true
                              ? "win"
                              : pos.won === false
                                ? "loss"
                                : "mixed"
                          }`}
                        >
                          {pos.won === true ? "WIN" : pos.won === false ? "LOSS" : "MIXED"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="detail-lede">
              No completed single-token buy→sell round-trips with SOL/USDC flow were
              found inside the latest {report.txScanned} transactions ({report.openMintsCount}{" "}
              one-sided position{report.openMintsCount === 1 ? "" : "s"}).
            </p>
          )}

          <p className="detail-attribution">
            On-chain check via Solana RPC (Helius) · Sampled from latest{" "}
            {report.txScanned} transactions{" "}
            {report.latestSignature ? (
              <>
                ·{" "}
                <a
                  href={`https://solscan.io/tx/${encodeURIComponent(report.latestSignature)}`}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  Latest tx on Solscan ↗
                </a>
              </>
            ) : null}
          </p>
        </div>
      )}
    </section>
  );
}
