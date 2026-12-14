"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { HackathonBannerStrip } from "@/components/SiteChrome";
import { HeroThreeCanvas } from "@/components/HeroThreeCanvas";
import { formatRealizedUsd } from "@/lib/format";

const HERO_PHRASES = [
  "that keep winning.",
  "sharing exit alpha.",
  "you traded against.",
] as const;

export interface HeroProofWallet {
  address: string;
  positiveTokenCount: number;
  realizedPnlUsd: number | null;
}

function shortProofAddr(address: string): string {
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

export function HeroSection({
  sourceLabel,
  analysisWindow,
  updatedLabel,
  walletsScreened,
  sampleAddress,
  proofWallet,
  qualifiedCount,
  excludedOutliers = 0,
  tokensCompared,
  onPrefillWallet,
}: {
  sourceLabel: string;
  analysisWindow: string;
  updatedLabel?: string;
  walletsScreened: number;
  sampleAddress: string | null;
  proofWallet?: HeroProofWallet | null;
  qualifiedCount?: number;
  excludedOutliers?: number;
  tokensCompared?: number;
  onPrefillWallet?: (address: string) => void;
}) {
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [heroInput, setHeroInput] = useState("");

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPhraseIndex((prev) => (prev + 1) % HERO_PHRASES.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, []);

  function jumpToCheck(targetAddress?: string) {
    const candidate = (targetAddress ?? heroInput).trim() || sampleAddress || "";
    if (candidate) {
      if (onPrefillWallet) {
        onPrefillWallet(candidate);
      } else if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("house:prefill-wallet", { detail: { address: candidate } }),
        );
      }
    }
    const target = document.getElementById("wallet-check");
    target?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <section className="chainlens-hero" id="overview" aria-label="Hero overview">
      <HeroThreeCanvas />
      <div className="hero-vignette" aria-hidden="true" />
      <div className="hero-foreground">
        <div className="hero-live-pill">
          <span className="live-dot" aria-hidden="true" />
          <span>
            SNAPSHOT · {updatedLabel ?? sourceLabel} · {walletsScreened.toLocaleString("en-US")} wallets screened ({analysisWindow})
          </span>
        </div>

        <p className="eyebrow">Solana wallet intelligence</p>

        <h1>
          <span className="hero-static-line">Find the wallets</span>{" "}
          <span className="hero-cycle-wrap">
            {HERO_PHRASES.map((phrase) => (
              <span
                key={phrase}
                aria-hidden="true"
                className="hero-cycle-word hero-cycle-sizer"
              >
                {phrase}
              </span>
            ))}
            <span key={phraseIndex} className="hero-cycle-word hero-cycle-active">
              {HERO_PHRASES[phraseIndex]}
            </span>
          </span>
        </h1>

        <p className="hero-subtitle">
          The House screens {walletsScreened.toLocaleString("en-US")} Solana top-trader
          records to separate persistent multi-token repeat winners from
          single-token luck and statistical outliers — sourced strictly from{" "}
          {sourceLabel}.
        </p>

        <form
          className="hero-trace-bar"
          onSubmit={(event) => {
            event.preventDefault();
            jumpToCheck();
          }}
        >
          <input
            type="text"
            value={heroInput}
            onChange={(event) => setHeroInput(event.target.value)}
            placeholder="Paste Solana address or leave blank…"
            aria-label="Quick trace Solana address"
            autoComplete="off"
          />
          <button type="submit" className="ember-btn">
            Trace Wallet →
          </button>
        </form>

        <div className="hero-subactions">
          <span>Read-only lookup · Zero signing · Deterministic snapshot</span>
          <a className="text-action" href="#workspace">
            Explore 3-panel workspace ↓
          </a>
          <a className="text-action" href="#wallet-check">
            Check my wallet →
          </a>
        </div>

        <div className="hero-proof-card" aria-label="Above-the-fold snapshot proof card">
          <span className="hero-proof-scan" aria-hidden="true" />
          <div className="hero-proof-head">
            <span className="hero-proof-badge">
              <span className="hero-proof-bars" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              VERIFIED SNAPSHOT PROOF · #01 BY REALIZED PNL (N ≥ 3)
            </span>
            {proofWallet ? (
              <Link
                href={`/wallet/${encodeURIComponent(proofWallet.address)}`}
                className="hero-proof-link"
              >
                Inspect {shortProofAddr(proofWallet.address)} ledger ↗
              </Link>
            ) : (
              <Link href="/weekly" className="hero-proof-link">
                Weekly evidence report ↗
              </Link>
            )}
          </div>

          {proofWallet ? (
            <div className="hero-proof-grid">
              <div className="hero-proof-cell">
                <span className="hero-proof-label">#01 Repeat Winner</span>
                <strong className="hero-proof-value">
                  <Link href={`/wallet/${encodeURIComponent(proofWallet.address)}`}>
                    {shortProofAddr(proofWallet.address)}
                  </Link>
                </strong>
                <span className="hero-proof-sub">
                  {proofWallet.positiveTokenCount} positive tokens
                  {tokensCompared ? ` across ${tokensCompared.toLocaleString("en-US")} pools` : ""}
                </span>
              </div>
              <div className="hero-proof-cell">
                <span className="hero-proof-label">Observed Aggregate PnL</span>
                <strong className="hero-proof-value">
                  {formatRealizedUsd(proofWallet.realizedPnlUsd)}
                </strong>
                <span className="hero-proof-sub">
                  Across {proofWallet.positiveTokenCount} positive pools · click wallet
                  for on-chain swap check →
                </span>
              </div>
              <div className="hero-proof-cell">
                <span className="hero-proof-label">Verified Cohort (N ≥ 3)</span>
                <strong className="hero-proof-value">
                  {(qualifiedCount ?? 0).toLocaleString("en-US")} repeat winners
                </strong>
                <span className="hero-proof-sub">
                  of {walletsScreened.toLocaleString("en-US")} screened ·{" "}
                  {excludedOutliers.toLocaleString("en-US")} statistical outliers withheld
                </span>
              </div>
            </div>
          ) : (
            <div className="hero-proof-empty">
              No N ≥ 3 repeat-winner receipt recorded in this snapshot yet.
            </div>
          )}

          <p className="hero-proof-disclosure">
            <strong>Profit-row disclosure:</strong> CoinGecko aggregate top-trader rows
            report positive-pool realized profit without counterparty loss pairing. Click
            any wallet to verify closed Solana swaps directly on-chain.
          </p>
        </div>

        <HackathonBannerStrip />
      </div>
    </section>
  );
}
