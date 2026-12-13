import { NextResponse } from "next/server";
import { getSnapshot } from "@/lib/server/snapshot";
import { publicWeekly } from "@/lib/public-api";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(publicWeekly(getSnapshot()), { headers: { "Cache-Control": "no-store" } });
}
