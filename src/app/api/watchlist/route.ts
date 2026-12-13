import { NextResponse } from "next/server";
import { getSnapshot } from "@/lib/server/snapshot";
import { publicWatchlist } from "@/lib/public-api";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(publicWatchlist(getSnapshot()), { headers: { "Cache-Control": "no-store" } });
}
