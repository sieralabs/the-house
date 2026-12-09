import { getHealthResponse } from "@/lib/server/health";
import { getSnapshot } from "@/lib/server/snapshot";

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(getHealthResponse(getSnapshot()));
}
