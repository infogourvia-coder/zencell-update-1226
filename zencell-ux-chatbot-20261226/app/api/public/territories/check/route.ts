import { NextResponse } from "next/server";
import { checkTerritoryAvailability } from "@/actions/crm/territories/territories";
import { rateLimitOrThrow } from "@/lib/rate-limit";

export async function GET(req: Request) {
  const rl = rateLimitOrThrow(req, "public:territory-check", { windowMs: 10 * 60 * 1000, max: 60 });
  if (!rl.ok) {
    return NextResponse.json(
      { ok: false, error: "Too many requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((rl.resetAt - Date.now()) / 1000))) } }
    );
  }
  const { searchParams } = new URL(req.url);
  const state = searchParams.get("state") ?? "";
  const district = searchParams.get("district") ?? "";
  const result = await checkTerritoryAvailability({ state, district });
  if (!result.ok) return NextResponse.json(result, { status: 400 });
  return NextResponse.json(result);
}

export async function POST(req: Request) {
  const rl = rateLimitOrThrow(req, "public:territory-check", { windowMs: 10 * 60 * 1000, max: 60 });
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
  const result = await checkTerritoryAvailability(body);
  if (!result.ok) return NextResponse.json(result, { status: 400 });
  return NextResponse.json(result);
}
