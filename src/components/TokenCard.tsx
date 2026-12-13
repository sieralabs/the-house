import Link from "next/link";
import type { TokenSnapshot } from "@/lib/contracts";
import { sanitizeDisplayText } from "@/lib/sanitize";
import { TokenAvatar } from "@/components/TokenAvatar";

export type TokenCardData = Pick<
  TokenSnapshot,
  "id" | "symbol" | "name" | "mint" | "priceUsd" | "priceChange24hPercent" | "houseSoldPercent"
> & {
  logoUrl?: string | null;
  holderSharePercent?: number | null;
  holderShareCount?: number;
  ohlcvPointCount: number;
  evidenceCount: number;
  priceChangeOutlier: boolean;
};

const numberFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

function formatNumber(value: number | null, suffix = "") {
  return value === null || !Number.isFinite(value)
    ? "—"
    : `${numberFormatter.format(value)}${suffix}`;
}

function formatTokenPrice(value: number | null) {
  if (value === null || !Number.isFinite(value) || value <= 0) return "Unavailable";
  if (value < 0.01) return `$${value.toPrecision(4)}`;
  if (value < 1) return `$${value.toFixed(4)}`;
  return `$${value.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

function formatPercentChange(value: number | null, priceChangeOutlier = false) {
  if (value === null || !Number.isFinite(value)) {
    return { text: "24h unavailable", outlier: false };
  }
  const normalized = Object.is(value, -0) ? 0 : value;
  if (priceChangeOutlier) {
    return {
      text: normalized >= 0 ? ">+1,000% outlier" : "<-1,000% outlier",
      outlier: true,
    };
  }
  return { text: `${numberFormatter.format(normalized)}%`, outlier: false };
}

function shortAddress(address: string | null | undefined) {
  return address ? `${address.slice(0, 4)}…${address.slice(-4)}` : "Unavailable";
}

export function TokenCard({ token, index }: { token: TokenCardData; index: number }) {
  const safeSymbol = sanitizeDisplayText(token.symbol, "TOKEN");
  const safeName = sanitizeDisplayText(token.name, "Unknown token");
  const change = formatPercentChange(token.priceChange24hPercent, token.priceChangeOutlier);

  return (
    <Link
      className="token-card"
      href={`/token/${encodeURIComponent(token.mint ?? token.id)}`}
      aria-label={`Open ${safeSymbol} token evidence`}
    >
      <TokenAvatar symbol={safeSymbol} logoUrl={token.logoUrl} index={index} />
      <div className="token-copy">
        <p className="token-symbol">{safeSymbol}</p>
        <p className="token-name">{safeName}</p>
        <small>{shortAddress(token.mint ?? token.id)}</small>
        <span className="token-evidence">
          {token.evidenceCount} evidence row{token.evidenceCount === 1 ? "" : "s"}
        </span>
      </div>
      <div className="token-stats">
        <strong>{formatTokenPrice(token.priceUsd)}</strong>
        <span
          className={
            change.outlier
              ? "outlier"
              : token.priceChange24hPercent !== null && token.priceChange24hPercent >= 0
                ? "positive"
                : "negative"
          }
        >
          {change.text}
        </span>
        <small>
          {token.houseSoldPercent !== null && token.houseSoldPercent !== undefined
            ? `House-sold ${formatNumber(token.houseSoldPercent, "%")}`
            : token.holderSharePercent !== null &&
                token.holderSharePercent !== undefined &&
                token.holderShareCount
              ? `Top-${token.holderShareCount} held ${formatNumber(token.holderSharePercent, "%")}`
              : "Holder share unavailable"}
        </small>
        <small>
          {token.ohlcvPointCount
            ? `${token.ohlcvPointCount} OHLCV point${token.ohlcvPointCount === 1 ? "" : "s"}`
            : "OHLCV unavailable"}
        </small>
      </div>
    </Link>
  );
}
