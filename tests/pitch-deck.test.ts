import { describe, expect, it } from "vitest";
import {
  buildPitchSlides,
  PITCH_DECK_META,
  PITCH_SLIDES,
  type PitchSnapshotStats,
} from "@/lib/pitch-deck-content";
import { API_TIERS } from "@/lib/server/billing/constants";

describe("The House pitch deck content invariants", () => {
  it("defines 10 sequential slides aligned to verified product facts", () => {
    expect(PITCH_SLIDES).toHaveLength(PITCH_DECK_META.totalSlides);
    expect(PITCH_SLIDES).toHaveLength(10);

    PITCH_SLIDES.forEach((slide, idx) => {
      expect(slide.number).toBe(String(idx + 1).padStart(2, "0"));
      expect(slide.title.length).toBeGreaterThan(10);
      expect(slide.speakerNote.length).toBeGreaterThan(20);
    });

    const pricingSlide = PITCH_SLIDES.find(
      (slide) => slide.layout === "pricing-settlement",
    );
    expect(pricingSlide).toBeDefined();
    if (pricingSlide && pricingSlide.layout === "pricing-settlement") {
      expect(pricingSlide.tiers[0].quota).toContain("10,000");
      expect(pricingSlide.tiers[2].price).toContain(`${API_TIERS.pro.priceUsdc} USDC`);
      expect(pricingSlide.tiers[3].price).toContain(
        `${API_TIERS.institutional.priceUsdc} USDC`,
      );
    }
  });

  it("interpolates live snapshot stats across cover, scoring, grid-2x2, api-terminal, moat-proof, and roadmap slides", () => {
    const stats: PitchSnapshotStats = {
      validatedTokenCount: 300,
      walletsScreened: 9654,
      qualifiedCount: 545,
      excludedOutliers: 37,
      outlierThresholdUsd: 1_250_000,
      ohlcvCount: 239,
      topHoldersCount: 229,
      houseSoldCount: 0,
      labelledCount: 300,
      generatedAt: "2026-12-15T03:20:38.574Z",
      source: "coingecko",
      analysisWindow: "30 days",
      topWallet: {
        rank: 1,
        positiveTokenCount: 34,
        realizedPnlUsd: 5.91,
      },
    };
    const slides = buildPitchSlides(stats);
    expect(slides).toHaveLength(10);

    const cover = slides.find((s) => s.id === "cover");
    expect(cover?.layout).toBe("cover");
    if (cover?.layout === "cover") {
      expect(cover.highlightProof.subline).toBe("300 Solana tokens · 9,654 wallets screened");
      expect(cover.highlightProof.metric).toBe("545");
      expect(cover.highlightProof.badge).toContain(
        "37 above $1,250,000 (Q3 + 3×IQR) outliers withheld",
      );
    }

    const scoring = slides.find((s) => s.id === "qualification");
    expect(scoring?.layout).toBe("scoring");
    if (scoring?.layout === "scoring") {
      expect(scoring.benchmarks[0].scoreLabel).toBe("9,654 wallets");
      expect(scoring.benchmarks[0].note).toBe("300 validated tokens");
      expect(scoring.benchmarks[1].scoreLabel).toBe("545 wallets");
      expect(scoring.benchmarks[2].scoreLabel).toBe("37 wallets");
      expect(scoring.benchmarks[2].mintShort).toBe("> $1,250,000 (Q3 + 3×IQR)");
      expect(scoring.speakerNote).toContain("37 above $1,250,000 (Q3 + 3×IQR)");
    }

    const pipeline = slides.find((s) => s.id === "coingecko-pipeline");
    expect(pipeline?.layout).toBe("grid-2x2");
    if (pipeline?.layout === "grid-2x2") {
      expect(pipeline.cards[2].body).toContain("239/300 OHLCV paths");
      expect(pipeline.cards[2].body).toContain("229/300 top-holder snapshots");
      expect(pipeline.cards[2].body).toContain("0/300 house-sold values");
      expect(pipeline.bounds[0].value).toBe("300 validated");
      expect(pipeline.bounds[1].value).toBe("239 / 300 live");
    }

    const workspace = slides.find((s) => s.id === "workspace-ux");
    expect(workspace?.layout).toBe("grid-2x2");
    if (workspace?.layout === "grid-2x2") {
      expect(workspace.cards[1].body).toContain("all 300 covered tokens");
      expect(workspace.cards[1].code).toBe("15 pages · 300 labelled mints");
    }

    const api = slides.find((s) => s.id === "api-sdk-mcp");
    expect(api?.layout).toBe("api-terminal");
    if (api?.layout === "api-terminal") {
      const parsed = JSON.parse(api.sampleJson);
      expect(parsed.generatedAt).toBe("2026-12-15T03:20:38.574Z");
      expect(parsed.totalQualified).toBe(545);
      expect(parsed.excludedOutliers).toBe(37);
      expect(parsed.wallets[0].positiveTokenCount).toBe(34);
      expect(parsed.wallets[0].realizedPnlUsd).toBe(5.91);
    }

    const moat = slides.find((s) => s.id === "moat-proof");
    expect(moat?.layout).toBe("moat-proof");
    if (moat?.layout === "moat-proof") {
      expect(moat.proofMetrics[2].value).toBe("37 Q3+3×IQR filtered");
    }

    const roadmap = slides.find((s) => s.id === "roadmap-cta");
    expect(roadmap?.layout).toBe("roadmap-cta");
    if (roadmap?.layout === "roadmap-cta") {
      expect(roadmap.shipped[0].body).toContain("Screens 9,654 wallets across 300 Solana tokens");
    }
  });

  it("computes Math.ceil(validatedTokenCount / 20) pages accurately for edge counts", () => {
    const singlePageSlides = buildPitchSlides({
      validatedTokenCount: 3,
      walletsScreened: 1,
      qualifiedCount: 0,
      excludedOutliers: 0,
      ohlcvCount: 0,
      topHoldersCount: 0,
      houseSoldCount: 0,
    });
    const workspaceSingle = singlePageSlides.find((s) => s.id === "workspace-ux");
    expect(workspaceSingle?.layout).toBe("grid-2x2");
    if (workspaceSingle?.layout === "grid-2x2") {
      expect(workspaceSingle.cards[1].code).toBe("1 page · 3 labelled mints");
    }

    const partialPageSlides = buildPitchSlides({
      validatedTokenCount: 305,
      walletsScreened: 9700,
      qualifiedCount: 550,
      excludedOutliers: 40,
      ohlcvCount: 250,
      topHoldersCount: 240,
      houseSoldCount: 1,
      labelledCount: 301,
    });
    const workspacePartial = partialPageSlides.find((s) => s.id === "workspace-ux");
    expect(workspacePartial?.layout).toBe("grid-2x2");
    if (workspacePartial?.layout === "grid-2x2") {
      expect(workspacePartial.cards[1].code).toBe("16 pages · 301 labelled mints");
    }
  });
});
