import { NextResponse } from "next/server";
import { isValidSolanaAddress } from "@/lib/wallet";
import { readJsonBody, RequestBodyTooLargeError } from "@/lib/server/request-body";
import { getBillingKeystore } from "@/lib/server/billing/keystore";
import { extractApiKey } from "@/lib/server/billing/meter";
import {
  HeliusConfigError,
  HeliusRateLimitError,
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
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  const apiKey = extractApiKey(request);
  let authenticated = false;

  if (apiKey) {
    const metered = getBillingKeystore().authenticateAndMeterApiKey(apiKey);
    if (!metered.ok) {
      return NextResponse.json(
        { error: metered.message, code: metered.code },
        { status: metered.status, headers },
      );
    }
    authenticated = true;
    headers["X-House-Tier"] = metered.tier;
    headers["X-House-Key-Prefix"] = metered.keyPrefix;
    headers["X-RateLimit-Limit"] = String(metered.rpmLimit);
    headers["X-RateLimit-Remaining"] = String(metered.remainingMinute);
    headers["X-Monthly-Quota"] = String(metered.monthlyQuota);
    headers["X-Monthly-Usage"] = String(metered.monthUsage);
  } else {
    headers["X-House-Tier"] = "public-anonymous";
  }

  try {
    const report = await inspectWalletViaHeliusRpc(address, process.env, {
      authenticated,
      request,
    });
    return NextResponse.json(report, { headers });
  } catch (error) {
    if (error instanceof HeliusRateLimitError) {
      return NextResponse.json({ error: error.message }, { status: 429, headers });
    }
    if (error instanceof HeliusConfigError) {
      return NextResponse.json({ error: error.message }, { status: 503, headers });
    }
    return NextResponse.json(
      { error: "Unable to complete live Solana RPC check right now. Try again shortly." },
      { status: 502, headers },
    );
  }
}
