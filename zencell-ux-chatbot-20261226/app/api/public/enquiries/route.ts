import { NextResponse } from "next/server";
import { createPublicEnquiry } from "@/actions/crm/enquiries/create-enquiry";
import { rateLimitOrThrow } from "@/lib/rate-limit";
import { verifyTurnstileIfEnabled } from "@/lib/turnstile";

function getIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim() || "unknown";
  return req.headers.get("x-real-ip") || "unknown";
}

export async function POST(req: Request) {
  const rl = rateLimitOrThrow(req, "public:enquiry-create", { windowMs: 10 * 60 * 1000, max: 20 });
  if (!rl.ok) {
    return NextResponse.json(
      { ok: false, error: "Too many requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((rl.resetAt - Date.now()) / 1000))) } }
    );
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  // Honeypot
  if (typeof body?.website_url === "string" && body.website_url.trim() !== "") {
    return NextResponse.json({ ok: true, refId: "ZH-00000000", trackingUrl: "" }, { status: 200 });
  }

  const ip = getIp(req);
  const turnstileOk = await verifyTurnstileIfEnabled(body?.turnstile_token ?? null, ip);
  if (!turnstileOk) {
    return NextResponse.json(
      { ok: false, error: "Please complete the human verification check and try again." },
      { status: 400 }
    );
  }

  const { website_url: _hp, turnstile_token: _ts, ...payload } = body ?? {};
  payload.user_agent = req.headers.get("user-agent")?.slice(0, 1000) || undefined;
  const headerIdempotencyKey = req.headers.get("x-idempotency-key")?.trim();
  if (!payload.idempotency_key && headerIdempotencyKey) {
    payload.idempotency_key = headerIdempotencyKey;
  }
  const result = await createPublicEnquiry(payload, { appUrl: process.env.NEXT_PUBLIC_APP_URL });
  if (!result.ok) {
    const status = result.statusCode ?? 400;
    if (status >= 500) {
      console.error("[PUBLIC_ENQUIRY_API]", { status, error: result.error, type: payload?.type });
    }
    return NextResponse.json(
      { ok: false, error: result.error, ...(result.fieldErrors ? { fieldErrors: result.fieldErrors } : {}) },
      { status }
    );
  }
  // Public-safe response only
  return NextResponse.json({
    ok: true,
    refId: result.refId,
    trackingUrl: result.trackingUrl,
    trackingToken: result.trackingToken,
  });
}
