import { NextResponse } from "next/server";
import { readJsonBody, RequestBodyTooLargeError } from "@/lib/server/request-body";
import { getBillingKeystore } from "@/lib/server/billing/keystore";
import { requireSessionWallet } from "@/lib/server/billing/meter";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const walletOrErr = requireSessionWallet(request);
  if (walletOrErr instanceof NextResponse) return walletOrErr;

  let body: unknown;
  try {
    body = await readJsonBody(request, 512);
  } catch (err) {
    if (err instanceof RequestBodyTooLargeError) {
      return NextResponse.json({ error: err.message }, { status: 413 });
    }
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const tierRaw =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as { tier?: unknown }).tier
      : null;

  const tier =
    tierRaw === "pro" || tierRaw === "institutional" ? tierRaw : null;
  if (!tier) {
    return NextResponse.json(
      { error: "Tier must be pro (10 USDC) or institutional (50 USDC)." },
      { status: 400 },
    );
  }

  const res = getBillingKeystore().createBillingIntent(walletOrErr, tier);
  if (!res.ok) {
    return NextResponse.json(
      { error: res.message, code: res.code },
      { status: res.status },
    );
  }
  return NextResponse.json(
    { ok: true, intent: res.data },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}
