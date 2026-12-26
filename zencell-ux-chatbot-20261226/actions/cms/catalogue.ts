"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { runInTransaction } from "@/lib/prisma-tx";
import {
  CATALOGUE_CATEGORIES,
  normalizeComposition,
  planProductImport,
  type ExistingProductRecord,
} from "@/lib/catalogue";
import {
  catalogueAdminFormSchema,
  canPublishCatalogueRow,
  categoryContentEntrySchema,
  mergeManuallyEditedFields,
  stateContentEntrySchema,
  type CatalogueAdminFormInput,
} from "@/lib/catalogue-cms";
import { parseSpreadsheetFile } from "@/lib/spreadsheet/parse";
import { makeUniqueSlug, slugifyProductName } from "@/lib/product-import";

const clean = (v?: string | null) => {
  const s = (v ?? "").trim();
  return s ? s : null;
};

async function requireEditor() {
  try {
    return await requireRole(["admin", "manager"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" as const };
    if (e instanceof AuthorizationError) return { error: "Forbidden" as const };
    throw e;
  }
}

async function requireAdmin() {
  try {
    return await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" as const };
    if (e instanceof AuthorizationError) return { error: "Forbidden" as const };
    throw e;
  }
}

const ADMIN_PRODUCT_SELECT = {
  id: true,
  code: true,
  sku: true,
  name: true,
  slug: true,
  generic_name: true,
  strength: true,
  composition: true,
  dosage_form: true,
  category_slug: true,
  packaging: true,
  veterinary: true,
  exportOnly: true,
  manufacturer: true,
  licenceRef: true,
  approvalDate: true,
  status: true,
  show_on_website: true,
  draftReason: true,
  duplicateOf: true,
  featuredRank: true,
  image: true,
  website_images: true,
  brand_name: true,
  pack_size: true,
  seoTitle: true,
  seoDescription: true,
  short_description: true,
  remarks: true,
  verifiedAgainstApproval: true,
  manuallyEditedFields: true,
  deletedAt: true,
  updatedAt: true,
} as const;

function serializeRow(row: any) {
  return {
    ...row,
    approvalDate: row.approvalDate ? new Date(row.approvalDate).toISOString().slice(0, 10) : null,
    deletedAt: row.deletedAt ? new Date(row.deletedAt).toISOString() : null,
    updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : null,
  };
}

function revalidateCatalogue() {
  revalidatePath("/[locale]/(routes)/admin/website/products", "page");
  revalidatePath("/[locale]/(site)/products", "page");
  revalidatePath("/[locale]/(site)", "page");
}

export type CatalogueListFilters = {
  search?: string;
  category?: string;
  status?: "all" | "published" | "draft" | "review" | "featured" | "deleted";
  page?: number;
  pageSize?: number;
};

export async function getCatalogueProductStats() {
  const actor = await requireEditor();
  if ("error" in actor) return { error: actor.error };

  const [total, published, draft, needsReview, featured, deleted] = await Promise.all([
    prismadb.crm_Products.count({ where: { deletedAt: null } }),
    prismadb.crm_Products.count({ where: { deletedAt: null, status: "ACTIVE", show_on_website: true } }),
    prismadb.crm_Products.count({ where: { deletedAt: null, status: "DRAFT" } }),
    prismadb.crm_Products.count({ where: { deletedAt: null, status: "DRAFT", draftReason: { not: null } } }),
    prismadb.crm_Products.count({ where: { deletedAt: null, featuredRank: { not: null } } }),
    prismadb.crm_Products.count({ where: { deletedAt: { not: null } } }),
  ]);

  return { data: { total, published, draft, needsReview, featured, deleted } };
}

export async function listCatalogueProductsAdmin(filters: CatalogueListFilters = {}) {
  const actor = await requireEditor();
  if ("error" in actor) return { error: actor.error, data: [], total: 0, page: 1, pageSize: 25 };

  const pageSize = Math.min(100, Math.max(5, filters.pageSize ?? 25));
  const page = Math.max(1, filters.page ?? 1);
  const where: any = {};

  if (filters.status === "deleted") {
    where.deletedAt = { not: null };
  } else {
    where.deletedAt = null;
    if (filters.status === "published") {
      where.status = "ACTIVE";
      where.show_on_website = true;
    } else if (filters.status === "draft") {
      where.status = "DRAFT";
    } else if (filters.status === "review") {
      where.status = "DRAFT";
      where.draftReason = { not: null };
    } else if (filters.status === "featured") {
      where.featuredRank = { not: null };
    }
  }

  if (filters.category && filters.category !== "all") {
    where.category_slug = filters.category;
  }

  if (filters.search?.trim()) {
    const q = filters.search.trim();
    where.OR = [
      { code: { contains: q, mode: "insensitive" } },
      { name: { contains: q, mode: "insensitive" } },
      { generic_name: { contains: q, mode: "insensitive" } },
      { composition: { contains: q, mode: "insensitive" } },
      { slug: { contains: q, mode: "insensitive" } },
    ];
  }

  const orderBy =
    filters.status === "featured"
      ? [{ featuredRank: "asc" as const }, { name: "asc" as const }]
      : [{ updatedAt: "desc" as const }, { name: "asc" as const }];

  const [total, rows] = await Promise.all([
    prismadb.crm_Products.count({ where }),
    prismadb.crm_Products.findMany({
      where,
      select: ADMIN_PRODUCT_SELECT,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return { data: rows.map(serializeRow), total, page, pageSize };
}

export async function createCatalogueProduct(raw: CatalogueAdminFormInput) {
  const actor = await requireEditor();
  if ("error" in actor) return { error: actor.error };

  const parsed = catalogueAdminFormSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Invalid product data" };
  const d = parsed.data;
  const isAdmin = actor.role === "admin";

  const wantsPublish = d.status === "ACTIVE" && isAdmin;
  if (wantsPublish && d.draftReason === "needs_verification" && !d.verifiedAgainstApproval) {
    return { error: 'Publishing a "needs_verification" product requires ticking "Verified against approval letter".' };
  }

  try {
    const currency =
      (await prismadb.currency.findUnique({ where: { code: "INR" }, select: { code: true } })) ??
      (await prismadb.currency.findFirst({ select: { code: true } }));
    if (!currency) return { error: "No currency configured in database." };

    const catMeta = CATALOGUE_CATEGORIES.find((c) => c.slug === d.category_slug);
    let categoryId: string | null = null;
    if (catMeta) {
      const cat = await prismadb.crm_ProductCategories.findFirst({
        where: { name: { equals: catMeta.name, mode: "insensitive" } },
        select: { id: true },
      });
      categoryId = cat?.id ?? null;
    }

    const row = await prismadb.crm_Products.create({
      data: {
        code: d.code,
        sku: d.code,
        name: d.name,
        slug: d.slug.toLowerCase(),
        generic_name: clean(d.generic_name),
        strength: clean(d.strength),
        composition: d.composition,
        normalizedComposition: normalizeComposition(d.composition),
        dosage_form: clean(d.dosage_form),
        category_slug: d.category_slug,
        categoryId,
        packaging: d.packaging ?? null,
        veterinary: d.veterinary,
        exportOnly: d.exportOnly,
        manufacturer: clean(d.manufacturer),
        licenceRef: clean(d.licenceRef),
        approvalDate: d.approvalDate ? new Date(`${d.approvalDate.slice(0, 10)}T00:00:00.000Z`) : null,
        status: wantsPublish ? "ACTIVE" : "DRAFT",
        show_on_website: wantsPublish,
        draftReason: clean(d.draftReason),
        duplicateOf: d.duplicateOf ?? [],
        featuredRank: d.featuredRank ?? null,
        image: clean(d.image),
        brand_name: clean(d.brand_name),
        pack_size: clean(d.pack_size),
        seoTitle: clean(d.seoTitle),
        seoDescription: clean(d.seoDescription),
        short_description: clean(d.short_description),
        remarks: d.remarks ?? null,
        verifiedAgainstApproval: Boolean(d.verifiedAgainstApproval),
        manuallyEditedFields: ["name", "slug", "composition", "seoTitle", "seoDescription"],
        type: "PRODUCT",
        unit_price: 0,
        currency: currency.code,
        createdBy: actor.id,
        updatedBy: actor.id,
      },
      select: ADMIN_PRODUCT_SELECT,
    });

    await writeAuditLog({
      entityType: "product",
      entityId: row.id,
      action: "created",
      changes: [{ field: "code", old: null, new: row.code }],
      userId: actor.id,
    });

    revalidateCatalogue();
    return { data: serializeRow(row) };
  } catch (err: any) {
    if (err?.code === "P2002") return { error: "A product with that code or slug already exists." };
    console.error("[CREATE_CATALOGUE_PRODUCT]", err);
    return { error: "Failed to create product" };
  }
}

export async function updateCatalogueProduct(raw: CatalogueAdminFormInput) {
  const actor = await requireEditor();
  if ("error" in actor) return { error: actor.error };

  const parsed = catalogueAdminFormSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Invalid product data" };
  const d = parsed.data;
  if (!d.id) return { error: "Product ID is required." };

  const before = await prismadb.crm_Products.findUnique({
    where: { id: d.id },
    select: ADMIN_PRODUCT_SELECT,
  });
  if (!before) return { error: "Product not found." };

  const isAdmin = actor.role === "admin";
  const wantsPublish = d.status === "ACTIVE" && (isAdmin || before.status === "ACTIVE");
  if (wantsPublish) {
    const gate = canPublishCatalogueRow(
      {
        draftReason: d.draftReason ?? before.draftReason,
        verifiedAgainstApproval: d.verifiedAgainstApproval ?? before.verifiedAgainstApproval,
      },
      d.verifiedAgainstApproval
    );
    if (!gate.ok) return { error: gate.error };
  }

  const nextData: Record<string, unknown> = {
    code: d.code,
    name: d.name,
    slug: d.slug.toLowerCase(),
    generic_name: clean(d.generic_name),
    strength: clean(d.strength),
    composition: d.composition,
    normalizedComposition: normalizeComposition(d.composition),
    dosage_form: clean(d.dosage_form),
    category_slug: d.category_slug,
    packaging: d.packaging ?? null,
    veterinary: d.veterinary,
    exportOnly: d.exportOnly,
    manufacturer: clean(d.manufacturer),
    licenceRef: clean(d.licenceRef),
    approvalDate: d.approvalDate ? new Date(`${d.approvalDate.slice(0, 10)}T00:00:00.000Z`) : null,
    status: wantsPublish ? "ACTIVE" : "DRAFT",
    show_on_website: wantsPublish,
    featuredRank: d.featuredRank ?? null,
    image: clean(d.image),
    brand_name: clean(d.brand_name),
    pack_size: clean(d.pack_size),
    seoTitle: clean(d.seoTitle),
    seoDescription: clean(d.seoDescription),
    short_description: clean(d.short_description),
    remarks: d.remarks ?? null,
    ...(d.verifiedAgainstApproval !== undefined
      ? { verifiedAgainstApproval: d.verifiedAgainstApproval }
      : {}),
  };

  const manuallyEditedFields = mergeManuallyEditedFields(
    before.manuallyEditedFields,
    before as unknown as Record<string, unknown>,
    nextData
  );

  try {
    const row = await prismadb.crm_Products.update({
      where: { id: d.id },
      data: {
        ...(nextData as any),
        manuallyEditedFields,
        updatedBy: actor.id,
      },
      select: ADMIN_PRODUCT_SELECT,
    });

    await writeAuditLog({
      entityType: "product",
      entityId: row.id,
      action:
        before.status !== "ACTIVE" && row.status === "ACTIVE"
          ? "published"
          : before.status === "ACTIVE" && row.status !== "ACTIVE"
            ? "unpublished"
            : "updated",
      changes: [{ field: "manuallyEditedFields", old: before.manuallyEditedFields, new: manuallyEditedFields }],
      userId: actor.id,
    });

    revalidateCatalogue();
    return { data: serializeRow(row) };
  } catch (err: any) {
    if (err?.code === "P2002") return { error: "Code or slug already used by another product." };
    console.error("[UPDATE_CATALOGUE_PRODUCT]", err);
    return { error: "Failed to update product" };
  }
}

export async function softDeleteCatalogueProduct(id: string) {
  const actor = await requireAdmin();
  if ("error" in actor) return { error: actor.error };

  try {
    await prismadb.crm_Products.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        deletedBy: actor.id,
        status: "DRAFT",
        show_on_website: false,
        featuredRank: null,
        updatedBy: actor.id,
      },
    });
    await writeAuditLog({
      entityType: "product",
      entityId: id,
      action: "deleted",
      changes: [{ field: "deletedAt", old: null, new: "soft-deleted" }],
      userId: actor.id,
    });
    revalidateCatalogue();
    return { ok: true };
  } catch (err) {
    console.error("[SOFT_DELETE_PRODUCT]", err);
    return { error: "Failed to delete product" };
  }
}

export async function restoreCatalogueProduct(id: string) {
  const actor = await requireAdmin();
  if ("error" in actor) return { error: actor.error };

  try {
    await prismadb.crm_Products.update({
      where: { id },
      data: {
        deletedAt: null,
        deletedBy: null,
        status: "DRAFT",
        show_on_website: false,
        updatedBy: actor.id,
      },
    });
    await writeAuditLog({
      entityType: "product",
      entityId: id,
      action: "restored",
      changes: [{ field: "deletedAt", old: "soft-deleted", new: null }],
      userId: actor.id,
    });
    revalidateCatalogue();
    return { ok: true };
  } catch (err) {
    console.error("[RESTORE_PRODUCT]", err);
    return { error: "Failed to restore product" };
  }
}

export async function duplicateCatalogueProduct(id: string) {
  const actor = await requireEditor();
  if ("error" in actor) return { error: actor.error };

  try {
    const src = await prismadb.crm_Products.findUnique({ where: { id } });
    if (!src) return { error: "Product not found." };

    const existingSlugs = new Set(
      (await prismadb.crm_Products.findMany({ where: { slug: { not: null } }, select: { slug: true } }))
        .map((r) => r.slug!)
    );
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    const newCode = `${src.code || src.sku || "ZC"}-COPY-${suffix}`;
    const newSlug = makeUniqueSlug(slugifyProductName(`${src.slug || src.name}-copy`), existingSlugs);

    const created = await prismadb.crm_Products.create({
      data: {
        code: newCode,
        sku: newCode,
        name: `${src.name} (Copy)`,
        slug: newSlug,
        generic_name: src.generic_name,
        strength: src.strength,
        composition: src.composition,
        normalizedComposition: src.normalizedComposition,
        dosage_form: src.dosage_form,
        category_slug: src.category_slug,
        categoryId: src.categoryId,
        packaging: src.packaging,
        veterinary: src.veterinary,
        exportOnly: src.exportOnly,
        manufacturer: src.manufacturer,
        licenceRef: src.licenceRef,
        approvalDate: src.approvalDate,
        status: "DRAFT",
        show_on_website: false,
        draftReason: "duplicate_formulation",
        duplicateOf: src.code ? [src.code] : [],
        featuredRank: null,
        image: src.image,
        brand_name: src.brand_name,
        pack_size: src.pack_size,
        seoTitle: src.seoTitle,
        seoDescription: src.seoDescription,
        short_description: src.short_description,
        remarks: src.remarks,
        type: src.type,
        unit_price: 0,
        currency: src.currency,
        createdBy: actor.id,
        updatedBy: actor.id,
      },
      select: ADMIN_PRODUCT_SELECT,
    });

    await writeAuditLog({
      entityType: "product",
      entityId: created.id,
      action: "created",
      changes: [{ field: "duplicatedFrom", old: src.code || src.id, new: newCode }],
      userId: actor.id,
    });

    revalidateCatalogue();
    return { data: serializeRow(created) };
  } catch (err) {
    console.error("[DUPLICATE_PRODUCT]", err);
    return { error: "Failed to duplicate product" };
  }
}

export async function bulkCatalogueAction(raw: {
  ids: string[];
  action: "publish" | "unpublish" | "delete" | "restore";
  verified?: boolean;
}) {
  const actor = await requireAdmin();
  if ("error" in actor) return { error: actor.error };

  const ids = Array.from(new Set((raw.ids ?? []).filter(Boolean)));
  if (ids.length === 0) return { error: "Select at least one product." };

  try {
    let updated = 0;
    let skipped = 0;

    if (raw.action === "publish") {
      const rows = await prismadb.crm_Products.findMany({
        where: { id: { in: ids }, deletedAt: null },
        select: { id: true, draftReason: true, verifiedAgainstApproval: true },
      });
      const eligibleIds: string[] = [];
      for (const r of rows) {
        const gate = canPublishCatalogueRow(r, raw.verified);
        if (gate.ok) eligibleIds.push(r.id);
        else skipped++;
      }
      if (eligibleIds.length > 0) {
        const res = await prismadb.crm_Products.updateMany({
          where: { id: { in: eligibleIds } },
          data: {
            status: "ACTIVE",
            show_on_website: true,
            ...(raw.verified ? { verifiedAgainstApproval: true } : {}),
            updatedBy: actor.id,
          },
        });
        updated = res.count;
      }
    } else if (raw.action === "unpublish") {
      const res = await prismadb.crm_Products.updateMany({
        where: { id: { in: ids }, deletedAt: null },
        data: { status: "DRAFT", show_on_website: false, updatedBy: actor.id },
      });
      updated = res.count;
    } else if (raw.action === "delete") {
      const res = await prismadb.crm_Products.updateMany({
        where: { id: { in: ids }, deletedAt: null },
        data: {
          deletedAt: new Date(),
          deletedBy: actor.id,
          status: "DRAFT",
          show_on_website: false,
          featuredRank: null,
          updatedBy: actor.id,
        },
      });
      updated = res.count;
    } else if (raw.action === "restore") {
      const res = await prismadb.crm_Products.updateMany({
        where: { id: { in: ids }, deletedAt: { not: null } },
        data: { deletedAt: null, deletedBy: null, status: "DRAFT", show_on_website: false, updatedBy: actor.id },
      });
      updated = res.count;
    }

    await writeAuditLog({
      entityType: "product",
      entityId: ids[0],
      action: raw.action === "delete" ? "deleted" : raw.action === "restore" ? "restored" : raw.action === "publish" ? "published" : "unpublished",
      changes: [{ field: "bulkAction", old: null, new: { action: raw.action, updated, skipped } }],
      userId: actor.id,
    });

    revalidateCatalogue();
    return { ok: true, updated, skipped };
  } catch (err) {
    console.error("[BULK_CATALOGUE_ACTION]", err);
    return { error: "Bulk action failed." };
  }
}

export async function toggleFeaturedProduct(id: string, featured: boolean) {
  const actor = await requireEditor();
  if ("error" in actor) return { error: actor.error };

  try {
    if (featured) {
      const currentCount = await prismadb.crm_Products.count({
        where: { deletedAt: null, featuredRank: { not: null } },
      });
      if (currentCount >= 30) {
        return { error: "Top 30 list is full. Remove a featured product first." };
      }
      const row = await prismadb.crm_Products.findUnique({
        where: { id },
        select: { id: true, featuredRank: true, manuallyEditedFields: true },
      });
      if (!row) return { error: "Product not found." };
      if (row.featuredRank != null) return { ok: true };
      const locked = Array.from(new Set([...(row.manuallyEditedFields || []), "featuredRank"]));
      await prismadb.crm_Products.update({
        where: { id },
        data: { featuredRank: currentCount + 1, manuallyEditedFields: locked, updatedBy: actor.id },
      });
    } else {
      await runInTransaction(async (tx) => {
        const current = await tx.crm_Products.findUnique({
          where: { id },
          select: { id: true, manuallyEditedFields: true },
        });
        if (!current) return;
        const locked = Array.from(new Set([...(current.manuallyEditedFields || []), "featuredRank"]));
        await tx.crm_Products.update({
          where: { id },
          data: { featuredRank: null, manuallyEditedFields: locked, updatedBy: actor.id },
        });
        const remaining = await tx.crm_Products.findMany({
          where: { deletedAt: null, featuredRank: { not: null } },
          orderBy: { featuredRank: "asc" },
          select: { id: true },
        });
        for (let i = 0; i < remaining.length; i++) {
          await tx.crm_Products.update({
            where: { id: remaining[i].id },
            data: { featuredRank: i + 1 },
          });
        }
      });
    }

    await writeAuditLog({
      entityType: "product",
      entityId: id,
      action: "updated",
      changes: [{ field: "featuredRank", old: !featured, new: featured }],
      userId: actor.id,
    });
    revalidateCatalogue();
    return { ok: true };
  } catch (err) {
    console.error("[TOGGLE_FEATURED]", err);
    return { error: "Failed to update featured status." };
  }
}

export async function reorderFeaturedProducts(orderedIds: string[]) {
  const actor = await requireEditor();
  if ("error" in actor) return { error: actor.error };

  const cleanIds = Array.from(new Set(orderedIds.filter(Boolean))).slice(0, 30);
  try {
    await runInTransaction(async (tx) => {
      await tx.crm_Products.updateMany({
        where: { deletedAt: null, featuredRank: { not: null }, id: { notIn: cleanIds } },
        data: { featuredRank: null },
      });
      for (let i = 0; i < cleanIds.length; i++) {
        await tx.crm_Products.update({
          where: { id: cleanIds[i] },
          data: { featuredRank: i + 1, updatedBy: actor.id },
        });
      }
    });
    await writeAuditLog({
      entityType: "product",
      entityId: cleanIds[0] || "featured-list",
      action: "updated",
      changes: [{ field: "featuredOrder", old: null, new: cleanIds.length }],
      userId: actor.id,
    });
    revalidateCatalogue();
    return { ok: true };
  } catch (err) {
    console.error("[REORDER_FEATURED]", err);
    return { error: "Failed to save Top 30 order." };
  }
}

export async function getCategoryAndStateContent() {
  const actor = await requireEditor();
  if ("error" in actor) return { error: actor.error };

  const settings = await prismadb.web_SiteSettings.findUnique({
    where: { key: "main" },
    select: { category_content: true, state_content: true },
  });
  return {
    data: {
      category_content: (settings?.category_content ?? {}) as Record<string, any>,
      state_content: (settings?.state_content ?? {}) as Record<string, any>,
    },
  };
}

export async function saveCategoryContent(raw: Record<string, unknown>) {
  const actor = await requireAdmin();
  if ("error" in actor) return { error: actor.error };

  const schema = z.record(z.string(), categoryContentEntrySchema);
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { error: "Invalid category content." };

  await prismadb.web_SiteSettings.upsert({
    where: { key: "main" },
    create: { key: "main", category_content: parsed.data, updatedBy: actor.id },
    update: { category_content: parsed.data, updatedBy: actor.id },
  });
  await writeAuditLog({
    entityType: "web_settings",
    entityId: "main",
    action: "updated",
    changes: [{ field: "category_content", old: null, new: Object.keys(parsed.data) }],
    userId: actor.id,
  });
  revalidateCatalogue();
  return { ok: true };
}

export async function saveStateContent(raw: Record<string, unknown>) {
  const actor = await requireAdmin();
  if ("error" in actor) return { error: actor.error };

  const schema = z.record(z.string(), stateContentEntrySchema);
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { error: "Invalid state content." };

  await prismadb.web_SiteSettings.upsert({
    where: { key: "main" },
    create: { key: "main", state_content: parsed.data, updatedBy: actor.id },
    update: { state_content: parsed.data, updatedBy: actor.id },
  });
  await writeAuditLog({
    entityType: "web_settings",
    entityId: "main",
    action: "updated",
    changes: [{ field: "state_content", old: null, new: Object.keys(parsed.data) }],
    userId: actor.id,
  });
  revalidatePath("/[locale]/(site)/pcd-pharma-franchise/[state]", "page");
  return { ok: true };
}

export async function importCatalogueSpreadsheet(formData: FormData) {
  const actor = await requireAdmin();
  if ("error" in actor) return { error: actor.error };

  const file = formData.get("file");
  const previewOnly = String(formData.get("previewOnly") ?? "true") === "true";
  if (!(file instanceof File)) return { error: "Select an .xlsx or .csv file." };
  if (file.size > 5 * 1024 * 1024) return { error: "File exceeds 5 MB limit." };

  try {
    const records = await parseSpreadsheetFile(file);
    if (records.length === 0) return { error: "Spreadsheet is empty." };

    const normalizedInputs = records.map((r) => {
      const lower: Record<string, string> = {};
      for (const [k, v] of Object.entries(r)) {
        lower[k.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_")] = String(v ?? "");
      }
      return {
        code: (lower.code || lower.product_code || lower.sku || "").trim(),
        name: (lower.name || lower.product_name || "").trim(),
        slug: (lower.slug || slugifyProductName(lower.name || lower.code || "product")).trim(),
        generic: lower.generic || lower.generic_name || null,
        strength: lower.strength || null,
        composition: lower.composition || "",
        form: lower.form || lower.dosage_form || null,
        category: (lower.category || lower.category_slug || "tablets").trim().toLowerCase(),
        packaging: (lower.packaging || "alu-alu-strip-box").trim().toLowerCase(),
        veterinary: ["true", "yes", "1"].includes((lower.veterinary || "").trim().toLowerCase()),
        exportOnly: ["true", "yes", "1"].includes((lower.exportonly || lower.export_only || "").trim().toLowerCase()),
        manufacturer: lower.manufacturer || null,
        licenceRef: lower.licenceref || lower.licence_ref || null,
        approvalDate: lower.approvaldate || lower.approval_date || null,
        status: (lower.status || "draft").trim().toLowerCase() === "published" ? "published" : "draft",
        draftReason: lower.draftreason || lower.draft_reason || null,
        duplicateOf: [],
        featuredRank: lower.featuredrank ? Number(lower.featuredrank) || null : null,
        image: lower.image || null,
        brandName: lower.brandname || lower.brand_name || null,
        packSize: lower.packsize || lower.pack_size || null,
        seoTitle: lower.seotitle || lower.seo_title || null,
        seoDescription: lower.seodescription || lower.seo_description || null,
        remarks: lower.remarks || null,
      };
    });

    const existingRows = (await prismadb.crm_Products.findMany({
      select: {
        ...ADMIN_PRODUCT_SELECT,
        normalizedComposition: true,
      },
    })) as unknown as ExistingProductRecord[];

    const plan = planProductImport(normalizedInputs, existingRows);
    if (previewOnly) {
      return {
        ok: true,
        previewOnly: true,
        summary: {
          total: plan.total,
          created: plan.created,
          updated: plan.updated,
          skipped: plan.skipped,
          published: plan.published,
          draft: plan.draft,
        },
        sample: plan.operations.slice(0, 15).map((op) => ({
          action: op.action,
          code: op.code,
          detail: op.action === "update" ? op.changedFields.join(", ") : op.action === "skip" ? op.reason : "new row",
        })),
      };
    }

    const currency =
      (await prismadb.currency.findUnique({ where: { code: "INR" }, select: { code: true } })) ??
      (await prismadb.currency.findFirst({ select: { code: true } }));
    if (!currency) return { error: "No currency configured." };

    let created = 0;
    let updated = 0;
    let skipped = 0;
    for (const op of plan.operations) {
      if (op.action === "skip") { skipped++; continue; }
      if (op.action === "create") {
        await prismadb.crm_Products.create({
          data: {
            ...(op.data as any),
            type: "PRODUCT",
            unit_price: 0,
            currency: currency.code,
            createdBy: actor.id,
            updatedBy: actor.id,
          },
        });
        created++;
      } else {
        await prismadb.crm_Products.update({
          where: { id: op.id },
          data: { ...(op.data as any), updatedBy: actor.id },
        });
        updated++;
      }
    }

    await writeAuditLog({
      entityType: "product",
      entityId: "catalogue-import",
      action: "imported",
      changes: [{ field: "summary", old: null, new: { created, updated, skipped } }],
      userId: actor.id,
    });
    revalidateCatalogue();
    return { ok: true, created, updated, skipped };
  } catch (err: any) {
    console.error("[IMPORT_CATALOGUE_SPREADSHEET]", err);
    return { error: err?.message || "Failed to parse or import spreadsheet." };
  }
}
