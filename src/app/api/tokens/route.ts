import { NextResponse } from "next/server";
import { getSnapshot } from "@/lib/server/snapshot";
import { parseTokenQuery, publicApiError, publicTokens } from "@/lib/public-api";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const snapshot = getSnapshot();
  const query = parseTokenQuery(new URL(request.url).searchParams);
  if ("error" in query) return NextResponse.json(publicApiError(snapshot, query.error), { status: 400 });
  return NextResponse.json(publicTokens(snapshot, query), { headers: { "Cache-Control": "no-store" } });
}
