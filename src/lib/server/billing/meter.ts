import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "./constants";
import { getBillingKeystore } from "./keystore";

export function extractSessionToken(request: Request): string | null {
  const cookieHeader = request.headers.get("cookie") ?? "";
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === SESSION_COOKIE_NAME) {
      const value = part.slice(eq + 1).trim();
      if (!value) return null;
      try {
        return decodeURIComponent(value);
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function requireSessionWallet(request: Request): string | NextResponse {
  const token = extractSessionToken(request);
  if (!token) {
    return NextResponse.json(
      { error: "Connect and sign in with Phantom or Solflare first." },
      { status: 401 },
    );
  }
  const wallet = getBillingKeystore().resolveSession(token);
  if (!wallet) {
    return NextResponse.json(
      { error: "Session expired; sign in with your Solana wallet again." },
      { status: 401 },
    );
  }
  return wallet;
}

export function extractApiKey(request: Request): string | null {
  const headerKey = request.headers.get("x-api-key")?.trim();
  if (headerKey) return headerKey;
  const auth = request.headers.get("authorization")?.trim() ?? "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    const candidate = auth.slice(7).trim();
    if (candidate.startsWith("th_live_")) return candidate;
  }
  return null;
}

export function meteredJsonResponse(
  request: Request,
  payload: unknown,
  initHeaders: Record<string, string> = {},
): NextResponse {
  const apiKey = extractApiKey(request);
  const baseHeaders: Record<string, string> = {
    "Cache-Control": "no-store",
    ...initHeaders,
  };

  if (!apiKey) {
    baseHeaders["X-House-Tier"] = "public-anonymous";
    return NextResponse.json(payload, { headers: baseHeaders });
  }

  const metered = getBillingKeystore().authenticateAndMeterApiKey(apiKey);
  if (!metered.ok) {
    return NextResponse.json(
      { error: metered.message, code: metered.code },
      { status: metered.status, headers: baseHeaders },
    );
  }

  baseHeaders["X-House-Tier"] = metered.tier;
  baseHeaders["X-House-Key-Prefix"] = metered.keyPrefix;
  baseHeaders["X-RateLimit-Limit"] = String(metered.rpmLimit);
  baseHeaders["X-RateLimit-Remaining"] = String(metered.remainingMinute);
  baseHeaders["X-Monthly-Quota"] = String(metered.monthlyQuota);
  baseHeaders["X-Monthly-Usage"] = String(metered.monthUsage);
  return NextResponse.json(payload, { headers: baseHeaders });
}
