import { NextResponse } from "next/server";
import { getSnapshot } from "@/lib/server/snapshot";
import { parseTokenQuery, publicApiError, publicTokens } from "@/lib/public-api";
import { meteredJsonResponse } from "@/lib/server/billing/meter";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(request: Request) {
  const snapshot = getSnapshot();
  const query = parseTokenQuery(new URL(request.url).searchParams);
  if ("error" in query) return NextResponse.json(publicApiError(snapshot, query.error), { status: 400 });
  return meteredJsonResponse(request, publicTokens(snapshot, query));
}
