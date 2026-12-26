"use server";
import { prismadb } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { z } from "zod";

async function ensureEditor() { try { return await requireRole(["admin", "manager"]); } catch (e) { if (e instanceof AuthenticationError || e instanceof AuthorizationError) return null; throw e; } }
const clean = (v?: string | null) => { const s = (v ?? "").trim(); return s ? s : null; };

export async function listWebsiteProducts() {
  return prismadb.crm_Products.findMany({
    where: { deletedAt: null },
    orderBy: [{ website_order: "asc" }, { name: "asc" }],
    select: { id: true, name: true, sku: true, slug: true, show_on_website: true, short_description: true, brochure_key: true, website_images: true, website_order: true, status: true, dosage_form: true, strength: true, pack_size: true },
  });
}

const schema = z.object({
  id: z.string().uuid(),
  slug: z.string().trim().max(200).optional().nullable(),
  show_on_website: z.boolean().default(false),
  short_description: z.string().trim().max(1000).optional().nullable(),
  brochure_key: z.string().trim().max(500).optional().nullable(),
  website_images: z.array(z.string().trim().max(500)).max(10).optional().nullable(),
  website_order: z.number().int().min(0).max(9999).default(0),
});

export async function updateProductWebsiteFields(raw: unknown) {
  const actor = await ensureEditor(); if (!actor) return { error: "Unauthorized" };
  const parsed = schema.safeParse(raw); if (!parsed.success) return { error: "Invalid product website data" };
  const d = parsed.data;
  try {
    const before = await prismadb.crm_Products.findUnique({ where: { id: d.id } });
    if (!before) return { error: "Product not found" };
    const row = await prismadb.crm_Products.update({
      where: { id: d.id },
      data: {
        slug: clean(d.slug)?.toLowerCase() ?? null,
        show_on_website: d.show_on_website,
        short_description: clean(d.short_description),
        brochure_key: clean(d.brochure_key),
        ...(d.website_images !== undefined ? { website_images: d.website_images ?? [] } : {}),
        website_order: d.website_order ?? 0,
        updatedBy: actor.id,
      },
    });
    await writeAuditLog({ entityType: "product", entityId: row.id, action: "updated", changes: [{ field: "website", old: { slug: before.slug, show_on_website: before.show_on_website }, new: { slug: row.slug, show_on_website: row.show_on_website } }], userId: actor.id });
    revalidatePath("/[locale]/(routes)/admin/website/products", "page");
    revalidatePath("/[locale]/(site)/products", "page");
    return { data: { id: row.id } };
  } catch (error: any) {
    console.error("[UPDATE_PRODUCT_WEBSITE]", error);
    if (error?.code === "P2002") return { error: "Slug already used by another product" };
    return { error: "Failed to update product" };
  }
}
