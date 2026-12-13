import { HouseClient } from "../dist/index.js";

const client = new HouseClient(process.env.HOUSE_BASE_URL ? { baseUrl: process.env.HOUSE_BASE_URL } : {});

const watchlist = await client.watchlist();
console.log(`Snapshot ${watchlist.generatedAt ?? "unknown"} · source ${watchlist.source} · window ${watchlist.analysisWindow}`);
console.log(`Qualified repeat winners: ${watchlist.totalQualified}; showing ${watchlist.wallets.length}`);

for (const wallet of watchlist.wallets) {
  console.log(`${wallet.rank}. ${wallet.address} · realized PnL ${wallet.realizedPnlUsd ?? "unavailable"} · positive tokens ${wallet.positiveTokenCount} · evidence rows ${wallet.evidenceRows}`);
}

const tokens = await client.tokens({ page: 1, pageSize: 5 });
console.log(`Token coverage: OHLCV ${tokens.coverageCounts.ohlcvPaths}/${tokens.coverageCounts.totalTokens}; top-holder ${tokens.coverageCounts.topHolderSnapshots}/${tokens.coverageCounts.totalTokens}; House-sold ${tokens.coverageCounts.houseSold}/${tokens.coverageCounts.totalTokens}`);
for (const token of tokens.tokens) {
  console.log(`${token.symbol} · ${token.name} · evidence rows ${token.evidenceRows}`);
}

const firstWinner = watchlist.wallets[0];
if (firstWinner) {
  const wallet = await client.wallet(firstWinner.address);
  console.log(`Wallet ${wallet.address}: verdict ${wallet.verdict}; evidence observations ${wallet.evidence?.observations.length ?? 0}`);
}
