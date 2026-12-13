import { WalletVerdictCard, StateMessage } from "@/components/HouseUi";
import { getSnapshot } from "@/lib/server/snapshot";
import { walletVerdictFromSnapshot } from "@/lib/ui";
import { isValidSolanaAddress } from "@/lib/wallet";
import { evaluateWalletEvidence } from "@/lib/server/wallet-verdict";
import { isWalletPnlStatisticalOutlier, positivePnlOutlierThreshold } from "@/lib/analytics";
import Link from "next/link";

const currencyFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
function formatUsd(value: number | null) { return value === null || !Number.isFinite(value) ? "Unavailable" : currencyFormatter.format(value); }

export default async function WalletPage({
  params,
}: {
  params: Promise<{ address: string }>;
}) {
  const { address } = await params;
  const snapshot = getSnapshot();
  const decodedAddress = decodeURIComponent(address);
  const wallet = isValidSolanaAddress(decodedAddress) ? snapshot.wallets.find((item) => item.address === decodedAddress) : undefined;
  const outlierThreshold = positivePnlOutlierThreshold(snapshot.wallets);
  const unsupportedOutlier = wallet ? isWalletPnlStatisticalOutlier(wallet, outlierThreshold) : false;
  const evidence = !unsupportedOutlier && isValidSolanaAddress(decodedAddress) ? snapshot.walletEvidence.find((item) => item.address === decodedAddress) ?? null : null;
  const evaluated = evaluateWalletEvidence(evidence, snapshot.analysisWindow);
  const verdict = unsupportedOutlier ? { ...evaluated, reason: "This wallet is a statistical outlier in the beta provider data, so its evidence is withheld pending independent verification." } : evaluated;
  const walletForCard = wallet && unsupportedOutlier ? { ...wallet, realizedPnlUsd: null, winRatePercent: null } : wallet;
  const evidenceRows = evidence?.observations ?? [];
  const tokenById = new Map(snapshot.tokens.map((token) => [token.id, token]));

  return (
    <main className="verdict-page">
      <Link className="back-link" href="/">← Back to dashboard</Link>
      <WalletVerdictCard snapshot={{ ...walletVerdictFromSnapshot(walletForCard, snapshot.source), verdict: verdict.verdict, reason: verdict.reason, dataQualityNote: unsupportedOutlier ? "This wallet is a statistical outlier in the beta provider data, so its aggregate PnL is withheld pending independent verification." : null }} />
      {!unsupportedOutlier && evidenceRows.length > 0 && <section className="wallet-evidence" aria-labelledby="wallet-evidence-title">
        <p className="eyebrow">Snapshot evidence</p>
        <h2 id="wallet-evidence-title">Token observations</h2>
        <p className="detail-lede">Validated rows recorded for this wallet in the {snapshot.analysisWindow} snapshot. Missing comparison fields stay unavailable.</p>
        <div className="evidence-list">{evidenceRows.map((observation) => {
          const token = tokenById.get(observation.tokenId);
          return <div className="evidence-row" key={observation.tokenId}>
            <strong>{token ? <Link href={`/token/${encodeURIComponent(token.mint ?? token.id)}`}>{observation.tokenSymbol}</Link> : observation.tokenSymbol}</strong>
            <span>Observed realized PnL {formatUsd(observation.repeatWinnerPnlUsd)}</span>
            <span>Comparison PnL {formatUsd(observation.userPnlUsd)}</span>
          </div>;
        })}</div>
        <p className="detail-attribution">Source: {snapshot.source} · Method: {evidence?.pnlMethod ?? "unavailable"} · Quote currency: {evidence?.quoteCurrency ?? "USD"}.</p>
      </section>}
      {!unsupportedOutlier && evidenceRows.length === 0 && <StateMessage state="empty" title="No evidence rows" detail={`This snapshot has no validated wallet-token observations for ${decodedAddress}.`} />}
    </main>
  );
}
