import { NextResponse } from "next/server";
import { isValidSolanaAddress } from "@/lib/wallet";
import { readJsonBody, RequestBodyTooLargeError } from "@/lib/server/request-body";
import {
  HeliusConfigError,
  inspectWalletViaHeliusRpc,
} from "@/lib/server/helius-wallet";

const MAX_BODY_BYTES = 512;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await readJsonBody(request, MAX_BODY_BYTES);
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) {
      return NextResponse.json({ error: error.message }, { status: 413 });
    }
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    !isValidSolanaAddress((body as { address?: unknown }).address)
  ) {
    return NextResponse.json({ error: "Enter a valid Solana address." }, { status: 400 });
  }

  const address = (body as { address: string }).address;

  try {
    const report = await inspectWalletViaHeliusRpc(address);
    return NextResponse.json(report, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof HeliusConfigError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    return NextResponse.json(
      { error: "Unable to complete live Solana RPC check right now. Try again shortly." },
      { status: 502 },
    );
  }
}
