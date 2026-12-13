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

/**
 * Formats live RPC stablecoin amounts preserving cent precision up to $100k
 * (e.g. $427.94 instead of rounding to $428).
 */
export function formatExactUsd(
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
  if (abs < 100_000) return `${sign}${centUsdFormatter.format(abs)}`;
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

/**
 * Computes combined and largest share percentages from CoinGecko top-holder
 * rows when available, returning null when no holder share percentages exist.
 */
export function summarizeTopHoldersShare(
  topHolders: ReadonlyArray<{ sharePercent?: number | null }> | null | undefined,
): { totalPercent: number; count: number; largestPercent: number } | null {
  if (!topHolders || topHolders.length === 0) return null;
  const shares = topHolders
    .map((holder) => holder.sharePercent)
    .filter(
      (value): value is number =>
        typeof value === "number" && Number.isFinite(value) && value >= 0,
    );
  if (shares.length === 0) return null;
  const totalRaw = shares.reduce((sum, share) => sum + share, 0);
  const totalPercent = Math.min(100, Math.round(totalRaw * 10) / 10);
  const largestPercent = Math.min(
    100,
    Math.round(Math.max(...shares) * 10) / 10,
  );
  return { totalPercent, count: shares.length, largestPercent };
}
