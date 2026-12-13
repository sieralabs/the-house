import { getSnapshot } from "@/lib/server/snapshot";
import { publicWatchlist } from "@/lib/public-api";
import { meteredJsonResponse } from "@/lib/server/billing/meter";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(request: Request) {
  const url = new URL(request.url);
  const rawLimit = Number(url.searchParams.get("limit") ?? "12");
  const limit = Number.isInteger(rawLimit) && rawLimit >= 1 ? Math.min(50, rawLimit) : 12;
  const sortBy = url.searchParams.get("sort") === "pnl" ? "pnl" : "recurrence";
  return meteredJsonResponse(request, publicWatchlist(getSnapshot(), limit, sortBy));
}
