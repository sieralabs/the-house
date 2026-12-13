import Link from "next/link";
import { SiteNavbar, SiteFooter } from "@/components/SiteChrome";
import { StateMessage } from "@/components/HouseUi";
import { TokenAvatar } from "@/components/TokenAvatar";
import { getSnapshot } from "@/lib/server/snapshot";
import { getTokenLogos } from "@/lib/server/token-logos";
import { tokenByParam } from "@/lib/analytics";
import { sanitizeDisplayText } from "@/lib/sanitize";

export const dynamic = "force-dynamic";

function formatPrice(value: number | null) {
  if (value === null || !Number.isFinite(value) || value <= 0) return "Unavailable";
  if (value < 0.01) return `$${value.toPrecision(4)}`;
  if (value < 1) return `$${value.toFixed(4)}`;
  return `$${value.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

function formatChange(value: number | null) {
  if (value === null || !Number.isFinite(value)) {
    return {
      label: "unavailable",
      detail: "The provider did not supply a usable 24h change.",
      outlier: false,
    };
  }
  const normalized = Object.is(value, -0) ? 0 : value;
  if (Math.abs(normalized) > 1000) {
    return {
      label: normalized > 0 ? ">+1,000%" : "<-1,000%",
      detail: "Extreme provider outlier; verify independently before using this metric.",
      outlier: true,
    };
  }
  return {
    label: `${normalized.toLocaleString("en-US", { maximumFractionDigits: 1 })}%`,
    detail: "Provider-reported 24h change.",
    outlier: false,
  };
}

export default async function TokenPage({
  params,
}: {
  params: Promise<{ mint: string }>;
}) {
  const { mint } = await params;
  const snapshot = getSnapshot();
  const tokenLogos = getTokenLogos();
  const sourceText =
    snapshot.source === "fixture" ? "Fixture demo" : "CoinGecko snapshot";
  const token = tokenByParam(snapshot, decodeURIComponent(mint));
  const points = token?.ohlcv ?? [];
  const maxClose = points.reduce((maximum, point) => Math.max(maximum, point.close), 0);
  const change = formatChange(token?.priceChange24hPercent ?? null);
  const safeSymbol = sanitizeDisplayText(token?.symbol, "TOKEN");
  const tokenLogoUrl = token?.mint ? (tokenLogos[token.mint] ?? null) : null;

  return (
    <>
      <SiteNavbar sourceText={sourceText} />
      <main className="detail-page">
        <Link className="back-link" href="/">
          ← Back to dashboard
        </Link>
        {token ? (
          <>
            <p className="eyebrow">
              Token evidence · {snapshot.source === "fixture" ? "Fixture demo" : "Snapshot"}
            </p>
            <div className="token-detail-head">
              <TokenAvatar symbol={safeSymbol} logoUrl={tokenLogoUrl} size="lg" />
              <h1>{safeSymbol}</h1>
            </div>
            <p className="detail-lede">
              {sanitizeDisplayText(token.name, "Unknown token")} · {token.mint ?? token.id}
            </p>

            <div className="detail-grid">
              <article className="detail-card">
                <span>Price</span>
                <strong>{formatPrice(token.priceUsd)}</strong>
                <small>
                  {token.priceUsd === null || token.priceUsd <= 0
                    ? "No usable provider price in this snapshot."
                    : "Provider market context."}
                </small>
              </article>

              <article className="detail-card">
                <span>24h change</span>
                <strong className={change.outlier ? "outlier" : undefined}>
                  {change.label}
                </strong>
                <small>{change.detail}</small>
              </article>

              <article className="detail-card">
                <span>House-sold percentage</span>
                <strong>
                  {token.houseSoldPercent === null || token.houseSoldPercent === undefined
                    ? "Unavailable"
                    : `${token.houseSoldPercent}%`}
                </strong>
                <small>
                  {token.houseSoldPercent === null || token.houseSoldPercent === undefined
                    ? "The snapshot does not support this metric for this token."
                    : "Only supplied snapshot fields are shown."}
                </small>
              </article>

              <article className="detail-card">
                <span>Holder evidence</span>
                <strong>
                  {token.holders?.length ? `${token.holders.length} points` : "Unavailable"}
                </strong>
                <small>
                  {token.topHolders?.length
                    ? `${token.topHolders.length} top holders`
                    : "Top-holder snapshot unavailable"}
                </small>
              </article>

              <article className="detail-card wide">
                <span>OHLCV path</span>
                {points.length === 1 ? (
                  <div className="ohlcv-single">
                    <span
                      className="ohlcv-dot"
                      title={`${points[0].time}: close ${points[0].close}`}
                    />
                    <p>Only one OHLCV point is available; no trend is drawn.</p>
                  </div>
                ) : points.length > 1 && maxClose > 0 ? (
                  <div className="ohlcv-path" aria-label={`${points.length} OHLCV points`}>
                    {points.map((point) => (
                      <span
                        key={point.time}
                        style={{
                          height: `${Math.max(4, Math.min(100, (point.close / maxClose) * 100))}%`,
                        }}
                        title={`${point.time}: close ${point.close}`}
                      />
                    ))}
                  </div>
                ) : (
                  <StateMessage
                    state="empty"
                    title="OHLCV unavailable"
                    detail="This snapshot contains no usable OHLCV path for the token."
                  />
                )}
              </article>
            </div>

            <p className="detail-attribution">
              Source: {snapshot.source} · Window: {snapshot.analysisWindow} · Market fields
              are context, not proof of wallet profit. Outlier percentages are capped
              and labelled rather than presented as precise facts.
            </p>
          </>
        ) : (
          <StateMessage
            state="empty"
            title="Token not found"
            detail="This token is not present in the current snapshot."
          />
        )}

        <SiteFooter sourceText={sourceText} analysisWindow={snapshot.analysisWindow} />
      </main>
    </>
  );
}
