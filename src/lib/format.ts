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

const utcDateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

/** Formats an ISO timestamp string into a concise human-readable UTC string. */
export function formatUtcTimestamp(
  value: string | null | undefined,
  fallback = "Unknown",
): string {
  if (!value || !value.trim()) return fallback;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return `${utcDateTimeFormatter.format(parsed)} UTC`;
}

/** Shortens a base58 Solana address to keep table and list rows aligned. */
export function shortSolanaAddress(
  value: string | null | undefined,
  head = 4,
  tail = 4,
): string {
  if (!value) return "Unavailable";
  if (value.length <= head + tail + 1) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}
