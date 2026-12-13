import { NextResponse } from "next/server";
import { readJsonBody, RequestBodyTooLargeError } from "@/lib/server/request-body";
import { getBillingKeystore } from "@/lib/server/billing/keystore";
import { requireSessionWallet } from "@/lib/server/billing/meter";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(request: Request) {
  const walletOrErr = requireSessionWallet(request);
  if (walletOrErr instanceof NextResponse) return walletOrErr;
  const store = getBillingKeystore();
  return NextResponse.json(
    {
      ok: true,
      plan: store.getWalletPlan(walletOrErr),
      keys: store.listKeys(walletOrErr),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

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

  const obj =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as { label?: unknown; activateTrial?: unknown })
      : {};

  const store = getBillingKeystore();
  if (obj.activateTrial === true) {
    const trialRes = store.activateProTrial(walletOrErr);
    if (!trialRes.ok) {
      return NextResponse.json(
        { error: trialRes.message, code: trialRes.code },
        { status: trialRes.status },
      );
    }
  }

  const label = typeof obj.label === "string" ? obj.label : "";
  const issued = store.createApiKey(walletOrErr, label);
  if (!issued.ok) {
    return NextResponse.json(
      { error: issued.message, code: issued.code },
      { status: issued.status },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      rawKey: issued.data.rawKey,
      key: issued.data.key,
      plan: store.getWalletPlan(walletOrErr),
      stats: store.getPublicStats(),
    },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}

export async function DELETE(request: Request) {
  const walletOrErr = requireSessionWallet(request);
  if (walletOrErr instanceof NextResponse) return walletOrErr;

  const queryId = new URL(request.url).searchParams.get("id");
  let keyId: unknown = queryId;
  if (!queryId) {
    let body: unknown;
    try {
      body = await readJsonBody(request, 512);
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }
    keyId =
      body && typeof body === "object" && !Array.isArray(body)
        ? (body as { id?: unknown }).id
        : null;
  }

  const res = getBillingKeystore().revokeApiKey(
    walletOrErr,
    typeof keyId === "string" ? keyId : "",
  );
  if (!res.ok) {
    return NextResponse.json(
      { error: res.message, code: res.code },
      { status: res.status },
    );
  }
  return NextResponse.json(
    { ok: true, revoked: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}
