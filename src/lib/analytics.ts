import type { HouseSnapshot } from "@/lib/contracts";

export interface ProfitShareMetric { value: number | null; label: string; detail: string; }

export function topTraderProfitShare(snapshot: HouseSnapshot): ProfitShareMetric {
  const threshold = positivePnlOutlierThreshold(snapshot.wallets);
  const profits = snapshot.wallets.filter((wallet) => !isWalletPnlStatisticalOutlier(wallet, threshold)).map((wallet) => wallet.realizedPnlUsd).filter((value): value is number => value !== null && Number.isFinite(value) && value > 0);
  if (profits.length < 2) return { value: null, label: "Insufficient data", detail: "At least two positive realized-PnL wallets are required after unsupported statistical outliers are excluded." };
  const total = profits.reduce((sum, value) => sum + value, 0);
  if (total <= 0) return { value: null, label: "Insufficient data", detail: "The snapshot has no positive realized profit denominator." };
  const top = Math.max(...profits);
  return { value: top / total, label: `${(top / total * 100).toFixed(1)}%`, detail: "Top wallet realized profit ÷ positive realized profit across covered wallets." };
}

export function overlapEdges(snapshot: HouseSnapshot) {
  const sets = snapshot.walletEvidence.map((entry) => ({ address: entry.address, tokens: new Set(entry.observations.map((item) => item.tokenId)) }));
  return sets.flatMap((left, index) => sets.slice(index + 1).map((right) => ({ left: left.address, right: right.address, overlap: [...left.tokens].filter((token) => right.tokens.has(token)).length })).filter((edge) => edge.overlap > 0));
}

export function concentrationDistribution(snapshot: HouseSnapshot) {
  const counts = new Map<string, number>();
  for (const wallet of snapshot.walletEvidence) for (const observation of wallet.observations) counts.set(observation.tokenId, (counts.get(observation.tokenId) ?? 0) + 1);
  return snapshot.tokens.map((token) => ({ token, count: counts.get(token.id) ?? 0 })).sort((a, b) => b.count - a.count || a.token.symbol.localeCompare(b.token.symbol));
}

export function labelCoverage(snapshot: HouseSnapshot) {
  const labelled = snapshot.tokens.filter((token) => token.labelled ?? Boolean(token.name.trim())).length;
  return { labelled, unlabelled: snapshot.tokens.length - labelled, total: snapshot.tokens.length };
}

export function tokenByParam(snapshot: HouseSnapshot, param: string) {
  return snapshot.tokens.find((token) => token.id === param || token.mint === param || token.symbol.toLowerCase() === param.toLowerCase());
}
function quantile(sorted: number[], q: number): number {
  if (!sorted.length) return 0;
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

export function positivePnlOutlierThreshold(wallets: WalletSnapshotLike[]): number | null {
  const values = wallets.map((wallet) => wallet.realizedPnlUsd).filter((value): value is number => value !== null && Number.isFinite(value) && value > 0).sort((a, b) => a - b);
  if (values.length < 8) return null;
  const q1 = quantile(values, 0.25);
  const q3 = quantile(values, 0.75);
  const iqr = q3 - q1;
  if (iqr <= 0) return null;
  return q3 + 3 * iqr;
}

export interface WalletSnapshotLike { realizedPnlUsd: number | null }

export function isWalletPnlStatisticalOutlier(wallet: WalletSnapshotLike, threshold: number | null): boolean {
  return threshold !== null && wallet.realizedPnlUsd !== null && Number.isFinite(wallet.realizedPnlUsd) && wallet.realizedPnlUsd > threshold;
}
