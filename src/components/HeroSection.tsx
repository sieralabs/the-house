"use client";

import { useEffect, useState } from "react";
import { HackathonBannerStrip } from "@/components/SiteChrome";

const HERO_PHRASES = [
  "that keep winning.",
  "sharing exit alpha.",
  "you traded against.",
] as const;

export function HeroSection({
  sourceLabel,
  analysisWindow,
  updatedLabel,
  walletsScreened,
  sampleAddress,
  onPrefillWallet,
}: {
  sourceLabel: string;
  analysisWindow: string;
  updatedLabel?: string;
  walletsScreened: number;
  sampleAddress: string | null;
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
      <div className="hero-live-pill">
        <span className="live-dot" aria-hidden="true" />
        <span>
          SNAPSHOT · {updatedLabel ?? sourceLabel} · {walletsScreened.toLocaleString("en-US")} wallets screened ({analysisWindow})
        </span>
      </div>

      <p className="eyebrow">Solana wallet intelligence</p>

      <h1>
        Find the wallets{" "}
        <span className="hero-cycle-wrap">
          <span key={phraseIndex} className="hero-cycle-word">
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

      <HackathonBannerStrip />
    </section>
  );
}
