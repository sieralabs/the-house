import Link from "next/link";
import type { TokenSnapshot } from "@/lib/contracts";

export type TokenCardData = Pick<TokenSnapshot, "id" | "symbol" | "name" | "mint" | "priceUsd" | "priceChange24hPercent" | "houseSoldPercent"> & { ohlcvPointCount: number };

const numberFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

function formatNumber(value: number | null, suffix = "") {
  return value === null || !Number.isFinite(value) ? "—" : `${numberFormatter.format(value)}${suffix}`;
}

function formatTokenPrice(value: number | null) {
  if (value === null || !Number.isFinite(value) || value <= 0) return "Unavailable";
  if (value < 0.01) return `$${value.toPrecision(4)}`;
  if (value < 1) return `$${value.toFixed(4)}`;
  return `$${value.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

function formatPercentChange(value: number | null) {
  if (value === null || !Number.isFinite(value)) return { text: "24h unavailable", outlier: false };
  const normalized = Object.is(value, -0) ? 0 : value;
  if (Math.abs(normalized) > 1000) return { text: normalized > 0 ? ">+1,000% outlier" : "<-1,000% outlier", outlier: true };
  return { text: `${numberFormatter.format(normalized)}%`, outlier: false };
}

function shortAddress(address: string | null | undefined) {
  return address ? `${address.slice(0, 4)}…${address.slice(-4)}` : "Unavailable";
}

export function TokenCard({ token, index, evidenceCount }: { token: TokenCardData; index: number; evidenceCount: number }) {
  const change = formatPercentChange(token.priceChange24hPercent);
  return <Link className={`token-card token-card-${index % 3}`} href={`/token/${encodeURIComponent(token.mint ?? token.id)}`} aria-label={`Open ${token.symbol} token evidence`}><div className="token-mark" aria-hidden="true">{token.symbol.slice(0, 1).toUpperCase()}</div><div className="token-copy"><p className="token-symbol">{token.symbol}</p><p className="token-name">{token.name}</p><small>{shortAddress(token.mint ?? token.id)}</small><span className="token-evidence">{evidenceCount} evidence row{evidenceCount === 1 ? "" : "s"}</span></div><div className="token-stats"><strong>{formatTokenPrice(token.priceUsd)}</strong><span className={change.outlier ? "outlier" : token.priceChange24hPercent !== null && token.priceChange24hPercent >= 0 ? "positive" : "negative"}>{change.text}</span><small>{token.houseSoldPercent === null || token.houseSoldPercent === undefined ? "House-sold unavailable" : `House-sold ${formatNumber(token.houseSoldPercent, "%")}`}</small><small>{token.ohlcvPointCount ? `${token.ohlcvPointCount} OHLCV point${token.ohlcvPointCount === 1 ? "" : "s"}` : "OHLCV unavailable"}</small></div></Link>;
}
