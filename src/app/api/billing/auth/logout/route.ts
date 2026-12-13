import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/server/billing/constants";
import { getBillingKeystore } from "@/lib/server/billing/keystore";
import { extractSessionToken } from "@/lib/server/billing/meter";

export const runtime = "nodejs";

export function POST(request: Request) {
  const token = extractSessionToken(request);
  if (token) {
    getBillingKeystore().deleteSession(token);
  }
  const res = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
