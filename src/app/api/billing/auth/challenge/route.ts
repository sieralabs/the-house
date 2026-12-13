import { NextResponse } from "next/server";
import { readJsonBody, RequestBodyTooLargeError } from "@/lib/server/request-body";
import { getBillingKeystore } from "@/lib/server/billing/keystore";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await readJsonBody(request, 512);
  } catch (err) {
    if (err instanceof RequestBodyTooLargeError) {
      return NextResponse.json({ error: err.message }, { status: 413 });
    }
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const wallet =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as { wallet?: unknown }).wallet
      : null;

  const result = getBillingKeystore().createChallenge(
    typeof wallet === "string" ? wallet : "",
  );
  if (!result.ok) {
    return NextResponse.json(
      { error: result.message, code: result.code },
      { status: result.status },
    );
  }
  return NextResponse.json(result.data, {
    headers: { "Cache-Control": "no-store" },
  });
}
