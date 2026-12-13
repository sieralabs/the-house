import Link from "next/link";
import { SiteNavbar, SiteFooter } from "@/components/SiteChrome";
import { WalletVerdictCard, StateMessage } from "@/components/HouseUi";
import { TokenAvatar } from "@/components/TokenAvatar";
import { WalletRpcPanel } from "@/components/WalletRpcPanel";
import { getSnapshot } from "@/lib/server/snapshot";
import { getTokenLogos } from "@/lib/server/token-logos";
import { walletVerdictFromSnapshot } from "@/lib/ui";
import { isValidSolanaAddress } from "@/lib/wallet";
import {
  comparisonEvidenceForWallet,
  evaluateWalletEvidence,
} from "@/lib/server/wallet-verdict";
import {
  isWalletPnlStatisticalOutlier,
  positivePnlOutlierThreshold,
} from "@/lib/analytics";
import { sanitizeDisplayText } from "@/lib/sanitize";
import { formatRealizedUsd } from "@/lib/format";
import { qualifiedRepeatWinnerRank } from "@/lib/public-api";

export const dynamic = "force-dynamic";

function formatUsd(value: number | null) {
  return formatRealizedUsd(value, "Unavailable");
}

export default async function WalletPage({
  params,
}: {
  params: Promise<{ address: string }>;
}) {
  const { address } = await params;
  const snapshot = getSnapshot();
  const tokenLogos = getTokenLogos();
  const sourceText =
    snapshot.source === "fixture" ? "Fixture demo" : "CoinGecko snapshot";
  const decodedAddress = decodeURIComponent(address);
  const wallet = isValidSolanaAddress(decodedAddress)
    ? snapshot.wallets.find((item) => item.address === decodedAddress)
    : undefined;

  const outlierThreshold = positivePnlOutlierThreshold(snapshot.wallets);
  const unsupportedOutlier = wallet
    ? isWalletPnlStatisticalOutlier(wallet, outlierThreshold)
    : false;

  const evidence =
    !unsupportedOutlier && isValidSolanaAddress(decodedAddress)
      ? comparisonEvidenceForWallet(snapshot, decodedAddress)
      : null;

  const evaluated = evaluateWalletEvidence(evidence, snapshot.analysisWindow);
  const verdict = unsupportedOutlier
    ? {
        ...evaluated,
        reason:
          "This wallet is a statistical outlier in the beta provider data, so its evidence is withheld pending independent verification.",
      }
    : evaluated;

  const walletForCard =
    wallet && unsupportedOutlier
      ? { ...wallet, realizedPnlUsd: null, winRatePercent: null }
      : wallet;
  const rankInfo = isValidSolanaAddress(decodedAddress)
    ? qualifiedRepeatWinnerRank(snapshot, decodedAddress)
    : null;
  const evidenceRows = evidence?.observations ?? [];
  const tokenById = new Map(snapshot.tokens.map((token) => [token.id, token]));

  return (
    <>
      <SiteNavbar sourceText={sourceText} activePath="/wallet" />
      <main className="verdict-page">
        <Link className="back-link" href="/">
          ← Back to dashboard
        </Link>

        <WalletVerdictCard
          snapshot={{
            ...walletVerdictFromSnapshot(walletForCard, snapshot.source),
            watchlistRank: unsupportedOutlier ? null : rankInfo?.watchlistRank ?? null,
            totalQualified: rankInfo?.totalQualified ?? null,
            totalWallets: rankInfo?.totalWallets ?? snapshot.wallets.length,
            verdict: verdict.verdict,
            reason: verdict.reason,
            dataQualityNote: unsupportedOutlier
              ? "This wallet is a statistical outlier in the beta provider data, so its aggregate PnL is withheld pending independent verification."
              : null,
          }}
        />

        {isValidSolanaAddress(decodedAddress) && (
          <WalletRpcPanel address={decodedAddress} />
        )}

        {!unsupportedOutlier && evidenceRows.length > 0 && (
          <section className="wallet-evidence" aria-labelledby="wallet-evidence-title">
            <p className="eyebrow">Snapshot evidence</p>
            <div className="evidence-head-row">
              <h2 id="wallet-evidence-title">Token observations</h2>
              {walletForCard?.realizedPnlUsd !== null &&
                walletForCard?.realizedPnlUsd !== undefined && (
                  <span className="ws-pill sage">
                    Sum across {evidenceRows.length} token
                    {evidenceRows.length === 1 ? "" : "s"}:{" "}
                    {formatUsd(walletForCard.realizedPnlUsd)}
                  </span>
                )}
            </div>
            <p className="detail-lede">
              Validated per-token rows recorded for this wallet in the{" "}
              {snapshot.analysisWindow} snapshot.
            </p>
            <div className="evidence-list">
              {evidenceRows.map((observation, index) => {
                const token = tokenById.get(observation.tokenId);
                const sym = sanitizeDisplayText(observation.tokenSymbol);
                const logoUrl = token?.mint ? (tokenLogos[token.mint] ?? null) : null;
                return (
                  <div className="evidence-row" key={observation.tokenId}>
                    <span className="evidence-token-cell">
                      <TokenAvatar symbol={sym} logoUrl={logoUrl} index={index} size="sm" />
                      <strong>
                        {token ? (
                          <Link href={`/token/${encodeURIComponent(token.mint ?? token.id)}`}>
                            {sym}
                          </Link>
                        ) : (
                          sym
                        )}
                      </strong>
                    </span>
                    <span>
                      Observed realized PnL {formatUsd(observation.repeatWinnerPnlUsd)}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="detail-attribution">
              Source: {snapshot.source} · Method: {evidence?.pnlMethod ?? "unavailable"} ·
              Quote currency: {evidence?.quoteCurrency ?? "USD"}.
            </p>
          </section>
        )}

        {!unsupportedOutlier && evidenceRows.length === 0 && (
          <StateMessage
            state="empty"
            title="No evidence rows"
            detail={`This snapshot has no validated wallet-token observations for ${decodedAddress}.`}
          />
        )}

        <SiteFooter sourceText={sourceText} analysisWindow={snapshot.analysisWindow} />
      </main>
    </>
  );
}
