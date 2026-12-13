const integerUsdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const centUsdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const subCentUsdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumSignificantDigits: 2,
  maximumSignificantDigits: 3,
});

/**
 * Formats observed realized PnL in USD without rounding small positive or
 * sub-cent amounts down to $0.
 */
export function formatRealizedUsd(
  value: number | null | undefined,
  unavailableLabel = "—",
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return unavailableLabel;
  }
  const normalized = Object.is(value, -0) ? 0 : value;
  const abs = Math.abs(normalized);
  if (abs === 0) return "$0.00";
  const sign = normalized < 0 ? "−" : "";
  if (abs < 0.01) return `${sign}${subCentUsdFormatter.format(abs)}`;
  if (abs < 100) return `${sign}${centUsdFormatter.format(abs)}`;
  return `${sign}${integerUsdFormatter.format(abs)}`;
}
