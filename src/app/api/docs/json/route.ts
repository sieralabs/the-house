import { NextResponse } from "next/server";
import { buildOpenApiSpec } from "@/lib/openapi";

export const dynamic = "force-dynamic";

const LOCAL_LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

export function GET(request: Request) {
  const url = new URL(request.url);
  const origin = LOCAL_LOOPBACK_HOSTS.has(url.hostname)
    ? url.origin
    : "https://the-house.sieralabs.com";
  return NextResponse.json(buildOpenApiSpec(origin), {
    headers: {
      "Cache-Control": "public, max-age=300",
    },
  });
}
