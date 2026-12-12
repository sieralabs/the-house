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

export function positiveTokenOutcomeCount(snapshot: HouseSnapshot, address: string): number {
  const entry = snapshot.walletEvidence.find((item) => item.address === address);
  return new Set((entry?.observations ?? []).filter((observation) => observation.repeatWinnerPnlUsd !== null && observation.repeatWinnerPnlUsd > 0).map((observation) => observation.tokenId)).size;
}

export function isQualifiedRepeatWinner(snapshot: HouseSnapshot, wallet: HouseSnapshot["wallets"][number], threshold = positivePnlOutlierThreshold(snapshot.wallets)): boolean {
  const positiveCount = wallet.positiveTokenCount ?? positiveTokenOutcomeCount(snapshot, wallet.address);
  return positiveCount >= 3 && wallet.realizedPnlUsd !== null && Number.isFinite(wallet.realizedPnlUsd) && wallet.realizedPnlUsd > 0 && !isWalletPnlStatisticalOutlier(wallet, threshold);
}

function qualifiedEvidence(snapshot: HouseSnapshot) {
  const threshold = positivePnlOutlierThreshold(snapshot.wallets);
  const qualified = new Set(snapshot.wallets.filter((wallet) => isQualifiedRepeatWinner(snapshot, wallet, threshold)).map((wallet) => wallet.address));
  return snapshot.walletEvidence.filter((entry) => qualified.has(entry.address));
}

export interface OverlapEdge { left: string; right: string; overlap: number }

const overlapEdgeCache = new WeakMap<HouseSnapshot, OverlapEdge[]>();

export function overlapEdges(snapshot: HouseSnapshot): OverlapEdge[] {
  const cached = overlapEdgeCache.get(snapshot);
  if (cached) return cached;
  const tokenWallets = new Map<string, string[]>();
  for (const entry of qualifiedEvidence(snapshot)) {
    for (const tokenId of new Set(entry.observations.map((item) => item.tokenId))) {
      tokenWallets.set(tokenId, [...(tokenWallets.get(tokenId) ?? []), entry.address]);
    }
  }
  const pairCounts = new Map<string, OverlapEdge>();
  for (const wallets of tokenWallets.values()) {
    const uniqueWallets = [...new Set(wallets)].sort();
    for (let leftIndex = 0; leftIndex < uniqueWallets.length; leftIndex += 1) {
      for (let rightIndex = leftIndex + 1; rightIndex < uniqueWallets.length; rightIndex += 1) {
        const left = uniqueWallets[leftIndex];
        const right = uniqueWallets[rightIndex];
        const key = `${left}\0${right}`;
        const edge = pairCounts.get(key) ?? { left, right, overlap: 0 };
        edge.overlap += 1;
        pairCounts.set(key, edge);
      }
    }
  }
  const edges = [...pairCounts.values()].sort((a, b) => b.overlap - a.overlap || a.left.localeCompare(b.left) || a.right.localeCompare(b.right));
  overlapEdgeCache.set(snapshot, edges);
  return edges;
}

export function concentrationDistribution(snapshot: HouseSnapshot) {
  const counts = new Map<string, number>();
  for (const wallet of qualifiedEvidence(snapshot)) for (const observation of wallet.observations) counts.set(observation.tokenId, (counts.get(observation.tokenId) ?? 0) + 1);
  if (counts.size === 0) return [];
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
  return q3 + 3 * iqr;
}

export function isSnapshotWalletPnlOutlier(snapshot: HouseSnapshot, address: string): boolean {
  const wallet = snapshot.wallets.find((item) => item.address === address);
  return wallet ? isWalletPnlStatisticalOutlier(wallet, positivePnlOutlierThreshold(snapshot.wallets)) : false;
}

export interface WalletSnapshotLike { realizedPnlUsd: number | null }

export function isWalletPnlStatisticalOutlier(wallet: WalletSnapshotLike, threshold: number | null): boolean {
  return threshold !== null && wallet.realizedPnlUsd !== null && Number.isFinite(wallet.realizedPnlUsd) && wallet.realizedPnlUsd > threshold;
}
