import { getSnapshot } from "@/lib/server/snapshot";
import { publicWeekly } from "@/lib/public-api";
import { meteredJsonResponse } from "@/lib/server/billing/meter";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(request: Request) {
  return meteredJsonResponse(request, publicWeekly(getSnapshot()));
}
