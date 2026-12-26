import { NextResponse } from "next/server";
import { prismadb } from "@/lib/prisma";
import { rateLimitOrThrow } from "@/lib/rate-limit";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const rl = rateLimitOrThrow(req, "public:enquiry-status", { windowMs: 10 * 60 * 1000, max: 60 });
  if (!rl.ok) {
    return NextResponse.json(
      { ok: false, error: "Too many requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((rl.resetAt - Date.now()) / 1000))) } }
    );
  }
  const { token } = await params;
  if (!token || token.length < 10) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }
  const enquiry = await prismadb.crm_Enquiries.findUnique({
    where: { tracking_token: token },
    select: {
      ref_id: true,
      type: true,
      stage: true,
      customer_visible_status: true,
      customer_visible_message: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  if (!enquiry) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({
    ok: true,
    data: {
      refId: enquiry.ref_id,
      type: enquiry.type,
      status: enquiry.customer_visible_status,
      message: enquiry.customer_visible_message,
      submittedAt: enquiry.createdAt,
      updatedAt: enquiry.updatedAt,
    },
  });
}
