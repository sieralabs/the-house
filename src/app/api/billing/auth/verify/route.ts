import { NextResponse } from "next/server";
import { readJsonBody, RequestBodyTooLargeError } from "@/lib/server/request-body";
import { SESSION_COOKIE_NAME } from "@/lib/server/billing/constants";
import { getBillingKeystore } from "@/lib/server/billing/keystore";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await readJsonBody(request, 1024);
  } catch (err) {
    if (err instanceof RequestBodyTooLargeError) {
      return NextResponse.json({ error: err.message }, { status: 413 });
    }
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const obj =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as { wallet?: unknown; nonce?: unknown; signature?: unknown })
      : {};

  const result = getBillingKeystore().verifyChallenge(
    typeof obj.wallet === "string" ? obj.wallet : "",
    typeof obj.nonce === "string" ? obj.nonce : "",
    typeof obj.signature === "string" ? obj.signature : "",
  );
  if (!result.ok) {
    return NextResponse.json(
      { error: result.message, code: result.code },
      { status: result.status },
    );
  }

  const res = NextResponse.json(
    {
      ok: true,
      wallet: result.data.wallet,
      expiresAt: result.data.expiresAt,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
  res.cookies.set(SESSION_COOKIE_NAME, result.data.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
  return res;
}
