"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { HouseSnapshot } from "@/lib/contracts";
import { sanitizeDisplayText } from "@/lib/sanitize";
import { formatRealizedUsd } from "@/lib/format";

export interface WatchlistRowItem {
  address: string;
  rank: number;
  positiveTokenCount: number;
  realizedPnlUsd: number | null;
  winRatePercent: number | null;
}

export interface OverlapEdgeItem {
  left: string;
  right: string;
  overlap: number;
}

export interface ConcentrationItem {
  id: string;
  symbol: string;
  count: number;
}

interface WorkspaceProps {
  source: HouseSnapshot["source"];
  sourceLabel: string;
  analysisWindow: string;
  updatedLabel: string;
  watchlist: WatchlistRowItem[];
  edges: OverlapEdgeItem[];
  distribution: ConcentrationItem[];
  walletsScreened: number;
  tokensCompared: number;
  topTraderShareLabel: string;
  coverageNumerator: number | null;
  coverageDenominator: number | null;
  coverageComplete: boolean;
  excludedOutliers: number;
}

const numberFmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

function shortAddr(addr: string) {
  return `${addr.slice(0, 4)}…${addr.slice(-4)}`;
}

function formatUsd(val: number | null) {
  return formatRealizedUsd(val);
}

const DONUT_COLORS = [
  "#ff9640",
  "#8fbf8f",
  "#91c9e8",
  "#b8a8e0",
  "#ffc894",
  "#5c534a",
];

export function InvestigationWorkspace(props: WorkspaceProps) {
  const [filterText, setFilterText] = useState("");
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

  const filteredWatchlist = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return props.watchlist;
    return props.watchlist.filter((w) => w.address.toLowerCase().includes(q));
  }, [filterText, props.watchlist]);

  // Build deterministic force-free radial/layered coordinates for SVG Overlap Network (max 10 edges)
  const graphData = useMemo(() => {
    const topEdges = props.edges.slice(0, 10);
    const nodeScores = new Map<string, number>();
    for (const edge of topEdges) {
      nodeScores.set(edge.left, (nodeScores.get(edge.left) ?? 0) + edge.overlap);
      nodeScores.set(edge.right, (nodeScores.get(edge.right) ?? 0) + edge.overlap);
    }
    const sortedNodes = [...nodeScores.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([address, weight]) => ({ address, weight }))
      .slice(0, 12);

    const nodeSet = new Set(sortedNodes.map((n) => n.address));
    const visibleEdges = topEdges.filter(
      (e) => nodeSet.has(e.left) && nodeSet.has(e.right),
    );

    const cx = 210;
    const cy = 152;
    const positioned = sortedNodes.map((node, idx) => {
      if (idx === 0) {
        return { ...node, x: cx, y: cy, isHub: true };
      }
      if (idx <= 4) {
        const angle = ((idx - 1) / 4) * Math.PI * 2 - Math.PI / 4;
        return {
          ...node,
          x: Math.round(cx + Math.cos(angle) * 86),
          y: Math.round(cy + Math.sin(angle) * 68),
          isHub: idx <= 2,
        };
      }
      const outerCount = Math.max(1, sortedNodes.length - 5);
      const angle = ((idx - 5) / outerCount) * Math.PI * 2 + 0.38;
      return {
        ...node,
        x: Math.max(52, Math.min(368, Math.round(cx + Math.cos(angle) * 154))),
        y: Math.max(28, Math.min(268, Math.round(cy + Math.sin(angle) * 112))),
        isHub: false,
      };
    });

    const byAddr = new Map(positioned.map((n) => [n.address, n]));
    return { nodes: positioned, edges: visibleEdges, byAddr };
  }, [props.edges]);

  // Build SVG donut slices from top 5 concentrated tokens + Other
  const donut = useMemo(() => {
    const top = props.distribution.slice(0, 5);
    const totalAll = props.distribution.reduce((s, d) => s + d.count, 0);
    const topSum = top.reduce((s, d) => s + d.count, 0);
    const other = Math.max(0, totalAll - topSum);
    const segments = [
      ...top.map((item, i) => ({
        label: sanitizeDisplayText(item.symbol),
        value: item.count,
        color: DONUT_COLORS[i % DONUT_COLORS.length],
      })),
      ...(other > 0
        ? [{ label: "Other tokens", value: other, color: DONUT_COLORS[5] }]
        : []),
    ];
    const safeTotal = Math.max(1, totalAll);
    const radius = 40;
    const circumference = 2 * Math.PI * radius;
    let accum = 0;
    const arcs = segments.map((seg) => {
      const frac = seg.value / safeTotal;
      const dash = frac * circumference;
      const offset = -accum * circumference;
      accum += frac;
      return {
        ...seg,
        pct: Math.round(frac * 100),
        dashArray: `${dash.toFixed(2)} ${(circumference - dash).toFixed(2)}`,
        dashOffset: offset.toFixed(2),
      };
    });
    return { arcs, totalAll };
  }, [props.distribution]);

  const coverageText =
    props.coverageNumerator !== null && props.coverageDenominator !== null
      ? `${props.coverageNumerator}/${props.coverageDenominator}`
      : "Unavailable";

  const coverageSub = props.coverageComplete
    ? "Target universe verified"
    : "Check weekly gaps report";

  return (
    <section
      className="workspace-window"
      id="workspace"
      aria-label="Solana investigation workspace"
    >
      <div id="leaderboard" className="workspace-titlebar">
        <div className="mac-dots">
          <span className="mac-dot red" aria-hidden="true" />
          <span className="mac-dot amber" aria-hidden="true" />
          <span className="mac-dot green" aria-hidden="true" />
          <span className="workspace-cmd">
            the-house — solana investigation workspace
          </span>
        </div>
        <div className="workspace-status">
          <span className="live-dot" aria-hidden="true" />
          <span>
            {props.sourceLabel} · {props.analysisWindow} · {props.updatedLabel}
          </span>
        </div>
      </div>

      <div className="workspace-grid">
        {/* LEFT PANEL: Repeat-Winner Watchlist */}
        <div className="ws-pane">
          <div className="ws-pane-head">
            <span className="ws-pane-title">Repeat-winner watchlist</span>
            <span className="ws-pill">
              N ≥ 3 · TOP {props.watchlist.length.toLocaleString("en-US")}
            </span>
          </div>

          <input
            type="text"
            className="ws-filter-input"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter wallet prefix (e.g. 92L7)…"
            aria-label="Filter watchlist wallets"
            autoComplete="off"
          />

          <div className="ws-watchlist-scroll">
            {filteredWatchlist.length > 0 ? (
              filteredWatchlist.map((wallet) => (
                <Link
                  key={wallet.address}
                  href={`/wallet/${encodeURIComponent(wallet.address)}`}
                  className="ws-wallet-card"
                >
                  <div className="ws-wallet-left">
                    <span className="ws-rank">
                      {String(wallet.rank).padStart(2, "0")}
                    </span>
                    <div>
                      <span className="ws-wallet-addr">
                        {shortAddr(wallet.address)}
                      </span>
                      <span className="ws-wallet-sub">
                        {wallet.positiveTokenCount} positive token
                        {wallet.positiveTokenCount === 1 ? "" : "s"}
                        {props.source === "fixture" && wallet.winRatePercent !== null
                          ? ` · ${numberFmt.format(wallet.winRatePercent)}% win`
                          : ""}
                      </span>
                    </div>
                  </div>
                  <div className="ws-wallet-pnl">
                    <strong>{formatUsd(wallet.realizedPnlUsd)}</strong>
                    <span>realized PnL →</span>
                  </div>
                </Link>
              ))
            ) : (
              <div className="state-message state-empty">
                <span className="state-dot" aria-hidden="true" />
                <div>
                  <strong>No matching wallets</strong>
                  <p>
                    {props.watchlist.length === 0
                      ? "Qualified wallets require at least 3 positive validated tokens."
                      : "Clear the address filter to view all ranked repeat winners."}
                  </p>
                </div>
              </div>
            )}
          </div>
          {props.excludedOutliers > 0 && (
            <p className="ws-kpi-note">
              {props.excludedOutliers.toLocaleString("en-US")} statistical outlier
              {props.excludedOutliers === 1 ? "" : "s"} withheld pending
              verification.
            </p>
          )}
        </div>

        {/* CENTER PANEL: Entity Overlap Relationship Graph */}
        <div className="ws-pane" id="analytics">
          <div className="ws-pane-head">
            <span className="ws-pane-title">Entity overlap network</span>
            <span className="ws-pill sage">
              {props.edges.length.toLocaleString("en-US")} shared link
              {props.edges.length === 1 ? "" : "s"}
            </span>
          </div>

          <div className="ws-graph-stage">
            {graphData.edges.length > 0 ? (
              <>
                <svg
                  className="ws-graph-svg"
                  viewBox="0 0 420 310"
                  role="img"
                  aria-label={`Interactive wallet overlap graph showing ${graphData.edges.length} shared token relationships`}
                >
                  <defs>
                    <filter id="glowEmber" x="-40%" y="-40%" width="180%" height="180%">
                      <feGaussianBlur stdDeviation="3" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>

                  {graphData.edges.map((edge, idx) => {
                    const a = graphData.byAddr.get(edge.left);
                    const b = graphData.byAddr.get(edge.right);
                    if (!a || !b) return null;
                    const active =
                      !hoveredNode ||
                      hoveredNode === edge.left ||
                      hoveredNode === edge.right;
                    const mx = (a.x + b.x) / 2;
                    const my = (a.y + b.y) / 2;
                    const highWeight = edge.overlap >= 10;
                    const showBadge =
                      hoveredNode === edge.left ||
                      hoveredNode === edge.right ||
                      (!hoveredNode && idx < 3);
                    return (
                      <g
                        key={`${edge.left}-${edge.right}`}
                        opacity={active ? 0.92 : 0.18}
                      >
                        <line
                          x1={a.x}
                          y1={a.y}
                          x2={b.x}
                          y2={b.y}
                          stroke={highWeight ? "#ff9640" : "#8fbf8f"}
                          strokeWidth={highWeight ? 2 : 1.3}
                          className={
                            idx % 2 === 0 ? "edge-flow-ember" : "edge-flow-sage"
                          }
                        />
                        {showBadge && (
                          <>
                            <rect
                              x={mx - 14}
                              y={my - 10}
                              width="28"
                              height="20"
                              rx="6"
                              fill="#120e0b"
                              stroke={highWeight ? "#ff9640" : "#8fbf8f"}
                              strokeOpacity="0.72"
                            />
                            <text
                              x={mx}
                              y={my + 4}
                              textAnchor="middle"
                              fill="#f7f1e8"
                              fontSize="11"
                              fontFamily="monospace"
                              fontWeight="700"
                            >
                              {edge.overlap}
                            </text>
                          </>
                        )}
                      </g>
                    );
                  })}

                  {graphData.nodes.map((node) => {
                    const isActive = hoveredNode === node.address;
                    return (
                      <Link
                        key={node.address}
                        href={`/wallet/${encodeURIComponent(node.address)}`}
                      >
                        <g
                          style={{ cursor: "pointer" }}
                          onMouseEnter={() => setHoveredNode(node.address)}
                          onMouseLeave={() => setHoveredNode(null)}
                        >
                          <circle
                            cx={node.x}
                            cy={node.y}
                            r={node.isHub ? 17 : 12}
                            fill={node.isHub ? "rgba(255,150,64,0.18)" : "rgba(143,191,143,0.16)"}
                            stroke={node.isHub ? "#ff9640" : "#8fbf8f"}
                            strokeWidth={isActive ? 2.6 : 1.6}
                            filter={node.isHub ? "url(#glowEmber)" : undefined}
                          />
                          <circle
                            cx={node.x}
                            cy={node.y}
                            r={node.isHub ? 5.5 : 4}
                            fill={node.isHub ? "#ff9640" : "#8fbf8f"}
                          />
                          <text
                            x={node.x}
                            y={node.y + (node.isHub ? 30 : 25)}
                            textAnchor="middle"
                            fill="#f7f1e8"
                            fontSize="11.5"
                            fontFamily="monospace"
                            fontWeight="600"
                            paintOrder="stroke"
                            stroke="#120e0b"
                            strokeWidth="5"
                            strokeLinejoin="round"
                          >
                            {shortAddr(node.address)}
                          </text>
                        </g>
                      </Link>
                    );
                  })}
                </svg>

                <div className="ws-graph-footer">
                  <div className="graph-legend">
                    <span>
                      <i className="legend-dot" style={{ background: "#ff9640" }} />
                      Cluster hub
                    </span>
                    <span>
                      <i className="legend-dot" style={{ background: "#8fbf8f" }} />
                      Repeat peer
                    </span>
                  </div>
                  <span>Hover or click node to inspect wallet →</span>
                </div>
              </>
            ) : (
              <div style={{ padding: 18 }}>
                <div className="state-message state-empty">
                  <span className="state-dot" aria-hidden="true" />
                  <div>
                    <strong>No overlap network yet</strong>
                    <p>
                      At least two qualified wallet rows sharing a token are
                      required to render cluster links.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT PANEL: Token Concentration Donut & Telemetry */}
        <div className="ws-pane">
          <div className="ws-pane-head">
            <span className="ws-pane-title">Token concentration</span>
            <span className="ws-pill">
              {props.tokensCompared.toLocaleString("en-US")} tokens
            </span>
          </div>

          {donut.arcs.length > 0 ? (
            <div className="ws-donut-wrap">
              <svg className="ws-donut-svg" viewBox="0 0 100 100" aria-hidden="true">
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke="#241e19"
                  strokeWidth="12"
                />
                {donut.arcs.map((arc) => (
                  <circle
                    key={arc.label}
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke={arc.color}
                    strokeWidth="12"
                    strokeDasharray={arc.dashArray}
                    strokeDashoffset={arc.dashOffset}
                    transform="rotate(-90 50 50)"
                  />
                ))}
                <text
                  x="50"
                  y="48"
                  textAnchor="middle"
                  fill="#f7f1e8"
                  fontSize="14"
                  fontWeight="800"
                >
                  {props.tokensCompared}
                </text>
                <text
                  x="50"
                  y="60"
                  textAnchor="middle"
                  fill="#b5a697"
                  fontSize="7"
                  fontFamily="monospace"
                >
                  TOKENS
                </text>
              </svg>

              <div className="ws-donut-legend">
                {donut.arcs.map((arc) => (
                  <div className="ws-donut-item" key={arc.label}>
                    <i
                      className="legend-dot"
                      style={{ background: arc.color, marginRight: 0 }}
                    />
                    <span>{arc.label}</span>
                    <strong>{arc.pct}%</strong>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="ws-kpi-list">
            <div className="ws-kpi-row">
              <span>Wallets screened</span>
              <strong>{props.walletsScreened.toLocaleString("en-US")}</strong>
            </div>
            <div className="ws-kpi-row">
              <span>Tokens compared</span>
              <strong>{props.tokensCompared.toLocaleString("en-US")}</strong>
            </div>
            <div className="ws-kpi-row">
              <span>Top-trader profit share</span>
              <strong>{props.topTraderShareLabel}</strong>
            </div>
            <div className="ws-kpi-row">
              <span>Universe coverage</span>
              <strong>{coverageText}</strong>
            </div>
          </div>

          <p className="ws-kpi-note">{coverageSub} · No missing data fabricated.</p>
        </div>
      </div>
    </section>
  );
}
