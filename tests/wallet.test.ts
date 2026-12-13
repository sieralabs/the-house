import { describe, expect, it } from "vitest";
import { encodeBase58, connectReadOnlyWallet, createReadOnlySignInMessage, createShareResultPayload, isValidSolanaAddress, validateReadOnlySignInMessage } from "@/lib/wallet";
import { comparisonEvidenceForWallet, evaluateWalletEvidence } from "@/lib/server/wallet-verdict";
import { snapshot as fixtureSnapshot } from "@/data/snapshot";

describe("Solana wallet validation", () => {
  it("accepts a canonical 32-byte Solana address", () => {
    expect(isValidSolanaAddress("11111111111111111111111111111111")).toBe(true);
  });

  it("rejects malformed, non-canonical, and wrong-size addresses", () => {
    expect(isValidSolanaAddress("0OIl")).toBe(false);
    expect(isValidSolanaAddress("1111111111111111111111111111111")).toBe(false);
    expect(isValidSolanaAddress("111111111111111111111111111111111")).toBe(false);
    expect(isValidSolanaAddress("11111111111111111111111111111110")).toBe(false);
  });

  it("base58 round trips a 32-byte public key", () => {
    const bytes = Uint8Array.from({ length: 32 }, (_, index) => index);
    expect(encodeBase58(bytes)).toBe("1thX6LZfHDZZKUs92febYZhYRcXddmzfzF2NvTkPNE");
  });

  it("preserves the nonce in the signed payload", async () => {
    const provider = { connect: async () => ({ publicKey: { toString: () => "11111111111111111111111111111111" } }), signMessage: async () => new Uint8Array(64) };
    await expect(connectReadOnlyWallet("phantom", provider, "challenge-123")).resolves.toMatchObject({ nonce: "challenge-123" });
  });

  it("creates and validates the exact read-only signing message", () => {
    const address = "11111111111111111111111111111111";
    const nonce = "challenge-123";
    const message = createReadOnlySignInMessage(address, nonce);
    expect(message).toBe("The House read-only sign-in\nWallet: 11111111111111111111111111111111\nNonce: challenge-123\nThis message does not authorize transactions.");
    expect(validateReadOnlySignInMessage(address, nonce, message)).toBe(true);
    expect(validateReadOnlySignInMessage(address, nonce, `${message} altered`)).toBe(false);
  });

  it("returns honest insufficient data for an unknown wallet", () => {
    expect(evaluateWalletEvidence(null, "2025-12-02 to 2026-01-01")).toEqual({
      verdict: "insufficient-data",
      reason: "No wallet trade evidence is recorded for this address in the 2025-12-02 to 2026-01-01 snapshot.",
    });
  });

  it("requires two complete loss-versus-House-exit comparisons", () => {
    const evidence = {
      address: "11111111111111111111111111111111",
      analysisWindow: "2025-12-02 to 2026-01-01",
      quoteCurrency: "USD" as const,
      pnlMethod: "realized trade PnL from snapshot" as const,
      observations: [
        { tokenId: "a", tokenSymbol: "A", userPnlUsd: -10, repeatWinnerPnlUsd: 20, userExitedBeforeWinner: true },
        { tokenId: "b", tokenSymbol: "B", userPnlUsd: -5, repeatWinnerPnlUsd: 8, userExitedBeforeWinner: true },
      ],
    };
    expect(evaluateWalletEvidence(evidence, evidence.analysisWindow).verdict).toBe("qualified-exit-liquidity");
    expect(evaluateWalletEvidence({ ...evidence, observations: [evidence.observations[0]] }, evidence.analysisWindow).verdict).toBe("not-qualified");
  });

  it("does not count repeated rows for one token as multiple covered tokens", () => {
    const evidence = {
      address: "11111111111111111111111111111111",
      analysisWindow: "2025-12-02 to 2026-01-01",
      quoteCurrency: "USD" as const,
      pnlMethod: "realized trade PnL from snapshot" as const,
      observations: [
        { tokenId: "a", tokenSymbol: "A", userPnlUsd: -10, repeatWinnerPnlUsd: 20, userExitedBeforeWinner: true },
        { tokenId: "a", tokenSymbol: "A", userPnlUsd: -8, repeatWinnerPnlUsd: 18, userExitedBeforeWinner: true },
      ],
    };
    expect(evaluateWalletEvidence(evidence, evidence.analysisWindow)).toEqual({
      verdict: "not-qualified",
      reason: "The 2025-12-02 to 2026-01-01 snapshot contains this wallet, but fewer than two covered comparisons show a wallet loss beside positive House exit PnL.",
    });
  });


  it("does not treat wallet-level enrichment PnL as token-specific evidence", () => {
    const snapshot = {
      ...fixtureSnapshot,
      walletEnrichment: {
        [fixtureSnapshot.wallets[0].address]: { pnlUsd: -320, tradesAvailable: true },
      },
    };
    const evidence = comparisonEvidenceForWallet(snapshot, fixtureSnapshot.wallets[0].address);
    expect(evidence?.observations.every((observation) => observation.userPnlUsd === null && observation.userExitedBeforeWinner === null)).toBe(true);
    expect(evaluateWalletEvidence(evidence, fixtureSnapshot.analysisWindow).verdict).toBe("insufficient-data");
  });

  it("builds a deterministic 1200x630 share payload", () => {
    expect(createShareResultPayload("11111111111111111111111111111111", "insufficient-data", "30-day window")).toEqual({
      width: 1200,
      height: 630,
      path: "/wallet/11111111111111111111111111111111",
      title: "The House wallet result",
      text: "The House: 1111…1111 insufficient data. Snapshot 30-day window.",
      verdict: "insufficient-data",
      analysisWindow: "30-day window",
    });
  });
});
