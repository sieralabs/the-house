import { NextResponse } from "next/server";
import { issueWalletChallenge, verifyReadOnlySignature } from "@/lib/server/wallet-auth";

const MAX_BODY_BYTES = 4096;

export async function GET() {
  try {
    return NextResponse.json({ nonce: issueWalletChallenge() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Read-only wallet sign-in is not configured." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_BODY_BYTES) return NextResponse.json({ error: "Request body is too large." }, { status: 413 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid sign-in payload." }, { status: 400 });
  try {
    if (!verifyReadOnlySignature(body as { address: unknown; nonce: unknown; message: unknown; signatureBase64: unknown })) return NextResponse.json({ error: "Read-only signature verification failed." }, { status: 401 });
  } catch { return NextResponse.json({ error: "Read-only wallet sign-in is not configured." }, { status: 503 }); }
  return NextResponse.json({ ok: true, address: (body as { address: string }).address }, { headers: { "Cache-Control": "no-store" } });
}
