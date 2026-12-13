"use client";

import { useMemo, useState } from "react";
import { TokenCard, type TokenCardData } from "@/components/TokenCard";

const PAGE_SIZE = 12;

export function TokenDirectory({ tokens }: { tokens: TokenCardData[] }) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return tokens;
    return tokens.filter((token) =>
      [token.symbol, token.name, token.mint ?? "", token.id].some((value) =>
        value.toLowerCase().includes(needle),
      ),
    );
  }, [query, tokens]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);

  return (
    <>
      <div className="token-controls">
        <label htmlFor="token-search">Search snapshot tokens</label>
        <input
          id="token-search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setPage(1);
          }}
          placeholder="Filter by symbol, name, or mint address…"
          autoComplete="off"
        />
        <span role="status">
          {filtered.length} result{filtered.length === 1 ? "" : "s"}
        </span>
      </div>

      <div className="token-grid">
        {visible.map((token, index) => (
          <TokenCard key={token.id} token={token} index={start + index} />
        ))}
      </div>

      {filtered.length === 0 && (
        <p className="coverage-note">No token in this snapshot matches the search.</p>
      )}

      {pageCount > 1 && (
        <div className="token-pagination" aria-label="Token pages">
          <button
            className="secondary"
            type="button"
            onClick={() => setPage(Math.max(1, currentPage - 1))}
            disabled={currentPage === 1}
          >
            Previous
          </button>
          <span role="status">
            Page {currentPage} of {pageCount}
          </span>
          <button
            className="secondary"
            type="button"
            onClick={() => setPage(Math.min(pageCount, currentPage + 1))}
            disabled={currentPage === pageCount}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}
