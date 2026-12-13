"use client";

import { useMemo, useState } from "react";
import { sanitizeDisplayText } from "@/lib/sanitize";

export interface ConcentrationBarRow {
  id: string;
  symbol: string;
  mint: string | null;
  count: number;
}

const DEFAULT_CAP = 12;

export function ConcentrationBreakdown({
  rows,
  labelledCount,
  unlabelledCount,
}: {
  rows: ConcentrationBarRow[];
  labelledCount: number;
  unlabelledCount: number;
}) {
  const [expanded, setExpanded] = useState(false);

  const symbolFreq = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of rows) {
      const safe = sanitizeDisplayText(row.symbol).toUpperCase();
      counts.set(safe, (counts.get(safe) ?? 0) + 1);
    }
    return counts;
  }, [rows]);

  const maxCount = Math.max(rows[0]?.count ?? 1, 1);
  const visibleRows = expanded ? rows : rows.slice(0, DEFAULT_CAP);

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

      {rows.length > DEFAULT_CAP && (
        <div style={{ marginTop: 14 }}>
          <button
            type="button"
            className="secondary"
            onClick={() => setExpanded((prev) => !prev)}
          >
            {expanded
              ? `Collapse to top ${DEFAULT_CAP}`
              : `Show all ${rows.length} tokens`}
          </button>
        </div>
      )}

      <div className="label-breakdown">
        <strong>Label coverage</strong>
        <span>
          {labelledCount + unlabelledCount > 0
            ? `${labelledCount} labelled · ${unlabelledCount} unlabelled`
            : "Insufficient data"}
        </span>
      </div>
    </>
  );
}
