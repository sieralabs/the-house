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
