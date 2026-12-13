import { describe, expect, it } from "vitest";
import { PITCH_DECK_META, PITCH_SLIDES } from "@/lib/pitch-deck-content";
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
});
