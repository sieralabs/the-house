import type { HouseSnapshot } from "@/lib/contracts";
import { getSnapshot } from "@/lib/server/snapshot";
import { getTokenLogos } from "@/lib/server/token-logos";

const WSOL_MINT = "So11111111111111111111111111111111111111112";
const STABLE_MINTS = new Set([
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
]);
const SPL_TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const TOKEN_2022_PROGRAM = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

const CACHE_TTL_MS = 5 * 60_000;
const MAX_CACHE_ENTRIES = 200;
const ANON_WINDOW_MS = 60_000;
const ANON_RPC_PER_IP_PER_MIN = 6;
const ANON_RPC_GLOBAL_PER_MIN = 20;
const MAX_ANON_TRACKED_IPS = 500;
const MAX_TX_PAGES = 2;
const TX_PAGE_LIMIT = 100;
const MIN_SOL_FLOW = 0.0005;
const MIXED_SOL_CONSIDERATION_MIN = 0.005;
const MIN_STABLE_FLOW = 0.05;
const TX_FEE_TOLERANCE_SOL = 0.02;
const EXACT_CLOSE_TOLERANCE = 1e-6;
const INVENTORY_CLOSE_TOLERANCE = 0.05;

export class HeliusConfigError extends Error {}
export class HeliusRateLimitError extends Error {}

export interface HeliusTokenBalanceChange {
  userAccount?: string | null;
  mint?: string | null;
  rawTokenAmount?: {
    tokenAmount?: string | null;
    decimals?: number | null;
  } | null;
}

export interface HeliusAccountData {
  account?: string | null;
  nativeBalanceChange?: number | null;
  tokenBalanceChanges?: HeliusTokenBalanceChange[] | null;
}

export interface HeliusEnhancedTx {
  signature?: string | null;
  slot?: number | null;
  timestamp?: number | null;
  fee?: number | null;
  feePayer?: string | null;
  transactionError?: unknown;
  accountData?: HeliusAccountData[] | null;
}

export interface RpcClosedPosition {
  mint: string;
  symbol: string;
  logoUrl: string | null;
  inSnapshot: boolean;
  buys: number;
  sells: number;
  netSol: number;
  netStableUsd: number;
  hadSolLeg: boolean;
  won: boolean | null;
}

export interface WalletRpcReport {
  ok: true;
  address: string;
  source: "solana-rpc";
  cached: boolean;
  checkedAt: string;
  solBalance: number;
  activeTokenCount: number | null;
  txScanned: number;
  windowHours: number;
  latestSignature: string | null;
  openMintsCount: number;
  closedRoundTrips: number;
  classifiedRoundTrips: number;
  winningRoundTrips: number;
  sampledWinRatePercent: number | null;
  totalClosedNetSol: number;
  totalClosedNetStableUsd: number;
  positions: RpcClosedPosition[];
}

interface MintFlowAccumulator {
  buys: number;
  sells: number;
  boughtQty: number;
  soldQty: number;
  netSol: number;
  netStableUsd: number;
  hadSolLeg: boolean;
  hadQuoteFlow: boolean;
}

const rpcCache = new Map<string, { expiresAt: number; data: Omit<WalletRpcReport, "cached"> }>();

function parseTokenAmount(change: HeliusTokenBalanceChange): number {
  const rawStr = change.rawTokenAmount?.tokenAmount;
  const decimals = Number(change.rawTokenAmount?.decimals ?? 0);
  if (!rawStr || !Number.isInteger(decimals) || decimals < 0) return 0;
  const parsed = Number(rawStr);
  if (!Number.isFinite(parsed)) return 0;
  return parsed / 10 ** decimals;
}

function resolveSolUsdPrice(snapshot?: HouseSnapshot): number | null {
  const wsol = snapshot?.tokens.find(
    (t) => t.mint === WSOL_MINT || t.id === "solana",
  );
  return wsol?.priceUsd && Number.isFinite(wsol.priceUsd) && wsol.priceUsd > 0
    ? wsol.priceUsd
    : null;
}

function classifyPositionOutcome(
  acc: Pick<MintFlowAccumulator, "netSol" | "netStableUsd" | "hadSolLeg">,
  solUsdPrice: number | null,
): boolean | null {
  const hasStable = Math.abs(acc.netStableUsd) >= MIN_STABLE_FLOW;
  if (!hasStable) return acc.netSol > 0;
  if (!acc.hadSolLeg && Math.abs(acc.netSol) < TX_FEE_TOLERANCE_SOL) {
    return acc.netStableUsd > 0;
  }
  if (solUsdPrice !== null) {
    return acc.netSol * solUsdPrice + acc.netStableUsd > 0;
  }
  return null;
}

function finalizePosition(
  mint: string,
  acc: MintFlowAccumulator,
  snapshotByMint: Map<string, HouseSnapshot["tokens"][number]>,
  tokenLogos: Record<string, string>,
  solUsdPrice: number | null,
): RpcClosedPosition {
  const tokenMeta = snapshotByMint.get(mint);
  const symbol = tokenMeta?.symbol || `${mint.slice(0, 4)}…${mint.slice(-4)}`;
  return {
    mint,
    symbol,
    logoUrl: tokenLogos[mint] ?? null,
    inSnapshot: Boolean(tokenMeta),
    buys: acc.buys,
    sells: acc.sells,
    netSol: Number(acc.netSol.toFixed(6)),
    netStableUsd: Number(acc.netStableUsd.toFixed(2)),
    hadSolLeg: acc.hadSolLeg,
    won: classifyPositionOutcome(acc, solUsdPrice),
  };
}

/**
 * Pure aggregator extracting completed single-mint swap round-trips in execution
 * order, closing exact cycles eagerly and reconciling bounded dust residuals at end.
 */
export function aggregateClosedSwapPositions(
  address: string,
  txs: HeliusEnhancedTx[],
  snapshot?: HouseSnapshot,
  tokenLogos: Record<string, string> = {},
): {
  windowHours: number;
  latestSignature: string | null;
  openMintsCount: number;
  closedRoundTrips: number;
  classifiedRoundTrips: number;
  winningRoundTrips: number;
  sampledWinRatePercent: number | null;
  totalClosedNetSol: number;
  totalClosedNetStableUsd: number;
  positions: RpcClosedPosition[];
} {
  const snapshotByMint = new Map(
    (snapshot?.tokens ?? [])
      .filter((t): t is typeof t & { mint: string } => Boolean(t.mint))
      .map((t) => [t.mint, t]),
  );
  const solUsdPrice = resolveSolUsdPrice(snapshot);

  const mintFlows = new Map<string, MintFlowAccumulator>();
  const closed: RpcClosedPosition[] = [];
  const timestamps: number[] = [];
  let latestSignature: string | null = null;

  for (const tx of txs) {
    if (!latestSignature && typeof tx.signature === "string" && tx.signature) {
      latestSignature = tx.signature;
    }
    if (typeof tx.timestamp === "number" && Number.isFinite(tx.timestamp)) {
      timestamps.push(tx.timestamp);
    }
  }

  // Helius returns newest-first; sort ascending by timestamp, then slot, then reverse array index.
  const chronological = txs
    .map((tx, idx) => ({ tx, idx }))
    .sort(
      (a, b) =>
        (a.tx.timestamp ?? 0) - (b.tx.timestamp ?? 0) ||
        (a.tx.slot ?? 0) - (b.tx.slot ?? 0) ||
        b.idx - a.idx,
    )
    .map((item) => item.tx);

  for (const tx of chronological) {
    if (tx.transactionError) continue;

    let solLamportsDelta = 0;
    let stableUsdDelta = 0;
    const tokenDeltas = new Map<string, number>();

    for (const acc of tx.accountData ?? []) {
      if (acc.account === address && typeof acc.nativeBalanceChange === "number") {
        solLamportsDelta += acc.nativeBalanceChange;
      }
      for (const tc of acc.tokenBalanceChanges ?? []) {
        if (tc.userAccount !== address || !tc.mint) continue;
        const amount = parseTokenAmount(tc);
        if (!Number.isFinite(amount) || amount === 0) continue;

        if (tc.mint === WSOL_MINT) {
          solLamportsDelta += Math.round(amount * 1e9);
        } else if (STABLE_MINTS.has(tc.mint)) {
          stableUsdDelta += amount;
        } else {
          tokenDeltas.set(tc.mint, (tokenDeltas.get(tc.mint) ?? 0) + amount);
        }
      }
    }

    if (tokenDeltas.size !== 1) continue;
    const [mint, tokenAmount] = [...tokenDeltas.entries()][0];
    const solDelta = solLamportsDelta / 1e9;
    const nonFeeSolDelta =
      tx.feePayer === address && typeof tx.fee === "number" && Number.isFinite(tx.fee)
        ? solDelta + tx.fee / 1e9
        : solDelta;
    const isStableSwapTx = Math.abs(stableUsdDelta) >= MIN_STABLE_FLOW;
    const hasMeaningfulSolLeg =
      (!isStableSwapTx && Math.abs(solDelta) >= MIN_SOL_FLOW) ||
      Math.abs(nonFeeSolDelta) >= MIXED_SOL_CONSIDERATION_MIN;
    if (!isStableSwapTx && !hasMeaningfulSolLeg) continue;

    let existing = mintFlows.get(mint);
    if (
      tokenAmount > 0 &&
      existing &&
      existing.buys > 0 &&
      existing.sells > 0 &&
      existing.boughtQty > 0 &&
      existing.hadQuoteFlow &&
      Math.abs(existing.boughtQty - existing.soldQty) <=
        existing.boughtQty * INVENTORY_CLOSE_TOLERANCE
    ) {
      const leftoverQty = Math.max(0, existing.boughtQty - existing.soldQty);
      closed.push(
        finalizePosition(mint, existing, snapshotByMint, tokenLogos, solUsdPrice),
      );
      mintFlows.delete(mint);
      existing =
        leftoverQty > existing.boughtQty * EXACT_CLOSE_TOLERANCE
          ? {
              buys: 0,
              sells: 0,
              boughtQty: leftoverQty,
              soldQty: 0,
              netSol: 0,
              netStableUsd: 0,
              hadSolLeg: false,
              hadQuoteFlow: false,
            }
          : undefined;
    }

    const active = existing ?? {
      buys: 0,
      sells: 0,
      boughtQty: 0,
      soldQty: 0,
      netSol: 0,
      netStableUsd: 0,
      hadSolLeg: false,
      hadQuoteFlow: false,
    };
    active.netSol += solDelta;
    active.netStableUsd += stableUsdDelta;
    if (hasMeaningfulSolLeg) active.hadSolLeg = true;
    active.hadQuoteFlow = true;
    if (tokenAmount > 0) {
      active.buys += 1;
      active.boughtQty += tokenAmount;
    } else {
      active.sells += 1;
      active.soldQty += Math.abs(tokenAmount);
    }

    const exactCycleClosed =
      active.buys > 0 &&
      active.sells > 0 &&
      active.boughtQty > 0 &&
      active.hadQuoteFlow &&
      Math.abs(active.boughtQty - active.soldQty) <=
        active.boughtQty * EXACT_CLOSE_TOLERANCE;

    if (exactCycleClosed) {
      closed.push(
        finalizePosition(mint, active, snapshotByMint, tokenLogos, solUsdPrice),
      );
      mintFlows.delete(mint);
    } else {
      mintFlows.set(mint, active);
    }
  }

  let openMintsCount = 0;
  for (const [mint, acc] of mintFlows.entries()) {
    const approxClosed =
      acc.buys > 0 &&
      acc.sells > 0 &&
      acc.boughtQty > 0 &&
      acc.hadQuoteFlow &&
      Math.abs(acc.boughtQty - acc.soldQty) <=
        acc.boughtQty * INVENTORY_CLOSE_TOLERANCE;

    if (approxClosed) {
      closed.push(
        finalizePosition(mint, acc, snapshotByMint, tokenLogos, solUsdPrice),
      );
    } else {
      openMintsCount += 1;
    }
  }

  closed.sort(
    (a, b) =>
      Math.abs(b.netSol) * 150 +
      Math.abs(b.netStableUsd) -
      (Math.abs(a.netSol) * 150 + Math.abs(a.netStableUsd)),
  );

  const classified = closed.filter((p) => p.won !== null);
  const winningRoundTrips = classified.filter((p) => p.won === true).length;
  const closedRoundTrips = closed.length;
  const classifiedRoundTrips = classified.length;
  const sampledWinRatePercent =
    classifiedRoundTrips > 0
      ? Number(((winningRoundTrips / classifiedRoundTrips) * 100).toFixed(1))
      : null;

  const totalClosedNetSol = Number(
    closed.reduce((sum, p) => sum + p.netSol, 0).toFixed(6),
  );
  const totalClosedNetStableUsd = Number(
    closed.reduce((sum, p) => sum + p.netStableUsd, 0).toFixed(2),
  );

  const windowHours =
    timestamps.length >= 2
      ? Number(((Math.max(...timestamps) - Math.min(...timestamps)) / 3600).toFixed(1))
      : 0;

  return {
    windowHours,
    latestSignature,
    openMintsCount,
    closedRoundTrips,
    classifiedRoundTrips,
    winningRoundTrips,
    sampledWinRatePercent,
    totalClosedNetSol,
    totalClosedNetStableUsd,
    positions: closed.slice(0, 15),
  };
}

async function heliusJsonRpc<T>(
  apiKey: string,
  method: string,
  params: unknown[],
): Promise<T> {
  const response = await fetch(
    `https://mainnet.helius-rpc.com/?api-key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    },
  );
  if (!response.ok) {
    throw new Error(`Helius RPC error (${response.status}).`);
  }
  const json = (await response.json()) as { result?: T; error?: { message?: string } };
  if (json.error || json.result === undefined) {
    throw new Error("Helius RPC returned an invalid response.");
  }
  return json.result;
}

async function fetchActiveTokenCount(apiKey: string, address: string): Promise<number | null> {
  const programs = [SPL_TOKEN_PROGRAM, TOKEN_2022_PROGRAM];
  const results = await Promise.allSettled(
    programs.map((programId) =>
      heliusJsonRpc<{
        value?: Array<{
          account?: {
            data?: {
              parsed?: {
                info?: {
                  mint?: string;
                  tokenAmount?: { uiAmount?: number | null };
                };
              };
            };
          };
        }>;
      }>(apiKey, "getTokenAccountsByOwner", [
        address,
        { programId },
        { encoding: "jsonParsed" },
      ]),
    ),
  );

  if (results.some((r) => r.status === "rejected")) {
    return null;
  }

  const activeMints = new Set<string>();
  for (const res of results) {
    if (res.status !== "fulfilled") continue;
    for (const item of res.value.value ?? []) {
      const info = item.account?.data?.parsed?.info;
      const amount = info?.tokenAmount?.uiAmount ?? 0;
      if (info?.mint && typeof amount === "number" && amount > 0) {
        activeMints.add(info.mint);
      }
    }
  }
  return activeMints.size;
}

const anonIpHits = new Map<string, number[]>();
let anonGlobalHits: number[] = [];

function resolveCallerIp(request?: Request): string {
  const forwarded = request?.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request?.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "anonymous";
}

function pruneWindow(timestamps: number[], cutoff: number): number[] {
  return timestamps.filter((ts) => ts > cutoff);
}

function consumeAnonymousRpcQuota(request?: Request): void {
  const now = Date.now();
  const cutoff = now - ANON_WINDOW_MS;
  anonGlobalHits = pruneWindow(anonGlobalHits, cutoff);
  if (anonGlobalHits.length >= ANON_RPC_GLOBAL_PER_MIN) {
    throw new HeliusRateLimitError(
      "Anonymous live Solana RPC capacity reached. Pass an API key or retry in a minute.",
    );
  }

  const caller = resolveCallerIp(request);
  const existing = pruneWindow(anonIpHits.get(caller) ?? [], cutoff);
  if (existing.length >= ANON_RPC_PER_IP_PER_MIN) {
    anonIpHits.set(caller, existing);
    throw new HeliusRateLimitError(
      "Too many unauthenticated live Solana RPC lookups. Pass an API key or wait a minute.",
    );
  }

  if (!anonIpHits.has(caller) && anonIpHits.size >= MAX_ANON_TRACKED_IPS) {
    for (const [key, hits] of anonIpHits.entries()) {
      if (pruneWindow(hits, cutoff).length === 0) anonIpHits.delete(key);
    }
    if (anonIpHits.size >= MAX_ANON_TRACKED_IPS) {
      const oldest = anonIpHits.keys().next().value;
      if (oldest) anonIpHits.delete(oldest);
    }
  }

  existing.push(now);
  anonIpHits.set(caller, existing);
  anonGlobalHits.push(now);
}

export function resetAnonymousRpcLimiterForTests(): void {
  anonIpHits.clear();
  anonGlobalHits = [];
}

export async function inspectWalletViaHeliusRpc(
  address: string,
  env: NodeJS.ProcessEnv = process.env,
  options: { authenticated?: boolean; request?: Request } = {},
): Promise<WalletRpcReport> {
  const apiKey = env.HELIUS_API_KEY?.trim();
  if (!apiKey) {
    throw new HeliusConfigError("Live Solana RPC check is not configured on this deployment.");
  }

  const cached = rpcCache.get(address);
  if (cached && cached.expiresAt > Date.now()) {
    return { ...cached.data, cached: true };
  }

  if (options.authenticated !== true) {
    consumeAnonymousRpcQuota(options.request);
  }

  const [balanceResult, activeTokenCount] = await Promise.all([
    heliusJsonRpc<{ value: number }>(apiKey, "getBalance", [address]),
    fetchActiveTokenCount(apiKey, address),
  ]);

  const allTxs: HeliusEnhancedTx[] = [];
  let beforeSignature: string | null = null;
  for (let page = 0; page < MAX_TX_PAGES; page += 1) {
    const url = new URL(`https://api-mainnet.helius-rpc.com/v0/addresses/${address}/transactions`);
    url.searchParams.set("api-key", apiKey);
    url.searchParams.set("limit", String(TX_PAGE_LIMIT));
    if (beforeSignature) {
      url.searchParams.set("before-signature", beforeSignature);
    }
    const response = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) {
      throw new Error(`Helius transaction history unavailable (${response.status}).`);
    }
    const batch = (await response.json()) as HeliusEnhancedTx[];
    if (!Array.isArray(batch) || batch.length === 0) break;
    allTxs.push(...batch);
    if (batch.length < TX_PAGE_LIMIT) break;
    const lastSig = batch[batch.length - 1]?.signature;
    if (!lastSig) break;
    beforeSignature = lastSig;
  }

  const snapshot = getSnapshot(env);
  const tokenLogos = getTokenLogos(env);
  const aggregated = aggregateClosedSwapPositions(address, allTxs, snapshot, tokenLogos);

  const reportData: Omit<WalletRpcReport, "cached"> = {
    ok: true,
    address,
    source: "solana-rpc",
    checkedAt: new Date().toISOString(),
    solBalance: Number(((balanceResult.value ?? 0) / 1e9).toFixed(4)),
    activeTokenCount,
    txScanned: allTxs.length,
    ...aggregated,
  };

  if (rpcCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = rpcCache.keys().next().value;
    if (oldestKey) rpcCache.delete(oldestKey);
  }
  rpcCache.set(address, { expiresAt: Date.now() + CACHE_TTL_MS, data: reportData });

  return { ...reportData, cached: false };
}
