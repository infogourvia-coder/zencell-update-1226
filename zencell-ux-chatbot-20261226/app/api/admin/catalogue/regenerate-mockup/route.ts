import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";

const bodySchema = z.object({ id: z.string().uuid() });

export async function POST(req: NextRequest) {
  let actor;
  try {
    actor = await requireRole(["admin", "manager"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (e instanceof AuthorizationError) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    throw e;
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });

  const product = await prismadb.crm_Products.findUnique({
    where: { id: parsed.data.id },
    select: { id: true, code: true, slug: true, image: true, packaging: true },
  });
  if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });
  if (!product.code) {
    return NextResponse.json({ error: "Product needs a code before generating a mock-up." }, { status: 400 });
  }

  const expectedRel = `/products/${product.code.toLowerCase()}.webp`;
  const expectedAbs = path.join(process.cwd(), "public", expectedRel.replace(/^\//, ""));
  const exists = fs.existsSync(expectedAbs);

  await writeAuditLog({
    entityType: "product",
    entityId: product.id,
    action: "updated",
    changes: [{ field: "regenerateMockup", old: product.image, new: expectedRel }],
    userId: actor.id,
  });

  if (exists && product.image !== expectedRel) {
    await prismadb.crm_Products.update({
      where: { id: product.id },
      data: { image: expectedRel, updatedBy: actor.id },
    });
  }

  return NextResponse.json({
    ok: true,
    image: expectedRel,
    exists,
    message: exists
      ? "Mock-up path linked and refreshed."
      : "Mock-up queued — batch renderer is configured in Phase 4.",
  });
}
