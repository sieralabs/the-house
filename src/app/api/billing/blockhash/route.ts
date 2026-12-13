import { NextResponse } from "next/server";
import { Connection } from "@solana/web3.js";
import { resolveMainnetRpcUrl } from "@/lib/server/billing/usdc-verify";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const connection = new Connection(resolveMainnetRpcUrl(), "confirmed");
    const latest = await connection.getLatestBlockhash("confirmed");
    return NextResponse.json(
      {
        ok: true,
        blockhash: latest.blockhash,
        lastValidBlockHeight: latest.lastValidBlockHeight,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to fetch Solana Mainnet blockhash right now." },
      { status: 502 },
    );
  }
}
