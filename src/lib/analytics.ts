import type { HouseSnapshot } from "@/lib/contracts";

export interface ProfitShareMetric { value: number | null; label: string; detail: string; }

export function topTraderProfitShare(snapshot: HouseSnapshot): ProfitShareMetric {
  const profits = snapshot.wallets.map((wallet) => wallet.realizedPnlUsd).filter((value): value is number => value !== null && Number.isFinite(value) && value > 0);
  if (profits.length < 2) return { value: null, label: "Insufficient data", detail: "At least two positive realized-PnL wallets are required to estimate the top-trader share." };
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
