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
    body = await readJsonBody(request, 1024);
  } catch (err) {
    if (err instanceof RequestBodyTooLargeError) {
      return NextResponse.json({ error: err.message }, { status: 413 });
    }
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const obj =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as { intentId?: unknown; txSignature?: unknown })
      : {};

  const store = getBillingKeystore();
  const res = await store.confirmBillingIntent(
    walletOrErr,
    typeof obj.intentId === "string" ? obj.intentId : "",
    typeof obj.txSignature === "string" ? obj.txSignature : "",
  );
  if (!res.ok) {
    return NextResponse.json(
      { error: res.message, code: res.code },
      { status: res.status },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      ...res.data,
      stats: store.getPublicStats(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
