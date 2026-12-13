const invalidTokenIdDetail = "invalid token id rejected from universe";

export function humanCoverageGap(gap: string) {
  const invalidSuffix = `: ${invalidTokenIdDetail}`;
  if (gap.endsWith(invalidSuffix)) {
    const token = gap.slice(0, -invalidSuffix.length);
    return `${token}: provider token identifier was invalid, so that market was omitted from coverage.`;
  }
  const separator = gap.indexOf(": ");
  const detail = (separator === -1 ? gap : gap.slice(separator + 2)).trim().toLowerCase();
  const tokenPrefix = separator === -1 ? "" : `${gap.slice(0, separator)}: `;
  if (detail === "invalid_pool_id") return `${tokenPrefix}One provider pool identifier was invalid, so that market was omitted from coverage.`;
  if (detail === "pool_history_unavailable") return `${tokenPrefix}Provider pool history is unavailable for part of the covered market.`;
  if (/top-trader fetch failed/i.test(detail)) {
    const token = gap.split(": ")[0];
    return `${token}: provider top-trader evidence is unavailable; affected wallets were not inferred.`;
  }
  if (/no top-trader rows/i.test(detail)) {
    const token = gap.split(": ")[0];
    return `${token}: no validated trader evidence was recorded for this token.`;
  }
  if (/top-holder snapshot unavailable/i.test(detail)) {
    const token = gap.split(": ")[0];
    return `${token}: top-holder evidence is unavailable from the provider.`;
  }
  if (/OHLCV endpoint unavailable/i.test(detail)) {
    const token = gap.split(": ")[0];
    return `${token}: OHLCV market history is unavailable from the provider.`;
  }
  if (separator === -1) return gap.replaceAll("_", " ");
  return `${gap.slice(0, separator + 2)}${gap.slice(separator + 2).replaceAll("_", " ")}`;
}

function entriesLabel(count: number, noun: string) {
  if (count === 1) return `1 ${noun}`;
  return `${count} ${noun.endsWith("y") ? `${noun.slice(0, -1)}ies` : `${noun}s`}`;
}

function coverageGapSummary(gap: string): { key: string; line: (count: number) => string } | null {
  const detail = gap.toLowerCase();
  if (/top-trader fetch failed/.test(detail)) return { key: "top-trader-unavailable", line: (count) => `Provider top-trader evidence is unavailable for ${entriesLabel(count, "token entry")}; affected wallets were not inferred.` };
  if (/no top-trader rows/.test(detail)) return { key: "no-validated-trader-rows", line: (count) => `No validated trader evidence was recorded for ${entriesLabel(count, "token entry")}.` };
  if (/automated, infrastructure, or unsupported/.test(detail)) return { key: "unsupported-trader-rows", line: (count) => `Automated, infrastructure, or unsupported top-trader rows were excluded across ${entriesLabel(count, "token entry")}.` };
  if (detail.endsWith(`: ${invalidTokenIdDetail}`)) return { key: "invalid-token-id", line: (count) => `Provider token identifiers were invalid for ${entriesLabel(count, "market entry")}; those markets were omitted from coverage.` };
  if (/wallet trades endpoint unavailable/.test(detail)) return { key: "wallet-trades-endpoint-unavailable", line: (count) => `Wallet trade-history evidence is unavailable from the provider for ${entriesLabel(count, "wallet entry")}.` };
  if (/top-holder snapshot unavailable/.test(detail)) return { key: "top-holder-unavailable", line: (count) => `Top-holder evidence is unavailable from the provider for ${entriesLabel(count, "token entry")}.` };
  if (/ohlcv endpoint unavailable/.test(detail)) return { key: "ohlcv-unavailable", line: (count) => `OHLCV market history is unavailable from the provider for ${entriesLabel(count, "token entry")}.` };
  if (detail.endsWith(": invalid_pool_id")) return { key: "invalid-pool-id", line: (count) => `Provider pool identifiers were invalid for ${entriesLabel(count, "market entry")}; those markets were omitted from coverage.` };
  if (detail.endsWith(": pool_history_unavailable")) return { key: "pool-history-unavailable", line: (count) => `Provider pool history is unavailable for ${entriesLabel(count, "market entry")}.` };
  return null;
}

export function summarizeCoverageGaps(gaps: string[]): string[] {
  const grouped = new Map<string, { count: number; line: (count: number) => string }>();
  const passthrough: string[] = [];
  for (const gap of gaps) {
    const summary = coverageGapSummary(gap);
    if (!summary) {
      passthrough.push(humanCoverageGap(gap));
      continue;
    }
    const current = grouped.get(summary.key) ?? { count: 0, line: summary.line };
    current.count += 1;
    grouped.set(summary.key, current);
  }
  return [...[...grouped.values()].map((group) => group.line(group.count)), ...passthrough];
}
