import { NextResponse } from "next/server";
import { prismadb } from "@/lib/prisma";
import { rateLimitOrThrow } from "@/lib/rate-limit";
import { getSignedBrochureDownloadUrl, normalizeBrochureKey } from "@/lib/brochure";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const rl = rateLimitOrThrow(req, "public:product-brochure", { windowMs: 10 * 60 * 1000, max: 60 });
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((rl.resetAt - Date.now()) / 1000))) } }
    );
  }

  const { slug } = await params;
  const safeSlug = typeof slug === "string" ? slug.trim() : "";
  if (!safeSlug) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const product = await prismadb.crm_Products.findFirst({
    where: {
      slug: safeSlug,
      status: "ACTIVE",
      show_on_website: true,
      deletedAt: null,
      brochure_key: { not: null },
    },
    select: { brochure_key: true },
  });

  const key = normalizeBrochureKey(product?.brochure_key);
  if (!key) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const signedUrl = await getSignedBrochureDownloadUrl(key);
  if (!signedUrl) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.redirect(signedUrl, 302);
}
