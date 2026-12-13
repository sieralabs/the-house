"use client";

import { useMemo, useState } from "react";
import { sanitizeDisplayText } from "@/lib/sanitize";

export interface ConcentrationBarRow {
  id: string;
  symbol: string;
  mint: string | null;
  count: number;
}

const PAGE_SIZE = 20;

function buildVisiblePages(currentPage: number, totalPages: number): Array<number | "ellipsis"> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: Array<number | "ellipsis"> = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  if (start > 2) pages.push("ellipsis");
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < totalPages - 1) pages.push("ellipsis");
  pages.push(totalPages);
  return pages;
}

export function ConcentrationBreakdown({
  rows,
  labelledCount,
  unlabelledCount,
}: {
  rows: ConcentrationBarRow[];
  labelledCount: number;
  unlabelledCount: number;
}) {
  const [page, setPage] = useState(1);

  const symbolFreq = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of rows) {
      const safe = sanitizeDisplayText(row.symbol).toUpperCase();
      counts.set(safe, (counts.get(safe) ?? 0) + 1);
    }
    return counts;
  }, [rows]);

  const maxCount = Math.max(rows[0]?.count ?? 1, 1);
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const offset = (safePage - 1) * PAGE_SIZE;
  const visibleRows = rows.slice(offset, offset + PAGE_SIZE);
  const pageTokens = buildVisiblePages(safePage, totalPages);

  return (
    <>
      <div className="distribution-list">
        {visibleRows.map((row) => {
          const safe = sanitizeDisplayText(row.symbol);
          const isDup = (symbolFreq.get(safe.toUpperCase()) ?? 0) > 1;
          const suffixSource = row.mint ?? row.id;
          const label =
            isDup && suffixSource.length >= 4
              ? `${safe} · ${suffixSource.slice(0, 4)}`
              : safe;
          const pct = Math.min(100, (row.count / maxCount) * 100);
          return (
            <div className="distribution-row" key={row.id}>
              <span title={`${safe} (${suffixSource})`}>{label}</span>
              <div className="bar">
                <i style={{ width: `${pct}%` }} />
              </div>
              <strong>{row.count}</strong>
            </div>
          );
        })}
      </div>

      {totalPages > 1 && (
        <nav className="dist-pagination" aria-label="Concentration pages">
          <button
            type="button"
            className="dist-page-btn"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            aria-label="Previous concentration page"
          >
            ←
          </button>
          <div className="dist-page-numbers">
            {pageTokens.map((item, idx) =>
              item === "ellipsis" ? (
                <span key={`e-${idx}`} className="dist-page-ellipsis" aria-hidden="true">
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  className={`dist-page-num${item === safePage ? " active" : ""}`}
                  aria-current={item === safePage ? "page" : undefined}
                  onClick={() => setPage(item)}
                >
                  {item}
                </button>
              ),
            )}
          </div>
          <button
            type="button"
            className="dist-page-btn"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            aria-label="Next concentration page"
          >
            →
          </button>
        </nav>
      )}

      <div className="label-breakdown">
        <strong>Label coverage</strong>
        <span>
          {labelledCount + unlabelledCount > 0
            ? `${offset + 1}–${Math.min(offset + visibleRows.length, rows.length)} of ${rows.length} · ${labelledCount} labelled`
            : "Insufficient data"}
        </span>
      </div>
    </>
  );
}
