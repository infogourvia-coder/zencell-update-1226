"use server";
import { prismadb } from "@/lib/prisma";
import { parseSpreadsheetFile } from "@/lib/spreadsheet/parse";
import { writeAuditLog } from "@/lib/audit-log";
import { revalidatePath } from "next/cache";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { makeUniqueSlug, parseShowOnWebsite } from "@/lib/product-import";

const REQUIRED_FIELDS = ["name", "type", "unit_price", "currency"];
const MAX_ROWS = 500;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

export type ProductImportIssue = {
  row: number;
  column: string;
  message: string;
};

export type ProductImportResult = {
  imported: number;
  updated: number;
  skipped: number;
  errors: string[];
  issues: ProductImportIssue[];
  preview?: Array<{
    row: number;
    sku: string | null;
    name: string;
    action: "create" | "update";
    showOnWebsite: boolean;
    slug: string;
  }>;
};

export async function importProducts(formData: FormData): Promise<ProductImportResult> {
  let actor;
  try {
    actor = await requireRole(["manager", "admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) throw new Error("Unauthorized");
    if (e instanceof AuthorizationError) throw new Error("Forbidden");
    throw e;
  }

  const userId = actor.id;
  const file = formData.get("file") as File | null;
  if (!file) throw new Error("No file provided");
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("File size exceeds 5MB limit.");
  }

  const duplicateMode =
    String(formData.get("duplicateMode") || "skip").toLowerCase() === "update"
      ? "update"
      : "skip";
  const autoCreateCategories =
    String(formData.get("autoCreateCategories") || "false").toLowerCase() === "true";
  const previewOnly =
    String(formData.get("previewOnly") || "false").toLowerCase() === "true";

  const data = await parseSpreadsheetFile(file);

  if (data.length > MAX_ROWS) {
    throw new Error(`Import limited to ${MAX_ROWS} rows. File contains ${data.length} rows.`);
  }

  const [categories, currencies, existingProducts] = await Promise.all([
    prismadb.crm_ProductCategories.findMany({ where: { isActive: true } }),
    prismadb.currency.findMany({ where: { isEnabled: true } }),
    prismadb.crm_Products.findMany({
      select: { id: true, sku: true, slug: true },
    }),
  ]);

  const categoryMap = new Map(categories.map((c) => [c.name.toLowerCase(), c.id]));
  const currencyCodes = new Set(currencies.map((c) => c.code));
  const existingBySku = new Map<string, { id: string; slug: string | null }>();
  const usedSlugs = new Set<string>();
  for (const p of existingProducts) {
    if (p.sku) existingBySku.set(p.sku.toLowerCase(), { id: p.id, slug: p.slug });
    if (p.slug) usedSlugs.add(p.slug.toLowerCase());
  }

  const seenSkus = new Set<string>();
  const toCreate: any[] = [];
  const toUpdate: Array<{ id: string; data: Record<string, any> }> = [];
  const errors: string[] = [];
  const issues: ProductImportIssue[] = [];
  const preview: NonNullable<ProductImportResult["preview"]> = [];
  const missingCategoryNames = new Set<string>();

  const pushError = (row: number, column: string, message: string) => {
    issues.push({ row, column, message });
    errors.push(`Row ${row} (${column}): ${message}`);
  };

  // Pre-collect unknown categories when auto-create is enabled (and not previewing).
  if (autoCreateCategories && !previewOnly) {
    for (const row of data) {
      const cat = row.category?.trim();
      if (cat && !categoryMap.has(cat.toLowerCase())) {
        missingCategoryNames.add(cat);
      }
    }
    for (const catName of Array.from(missingCategoryNames)) {
      try {
        const created = await prismadb.crm_ProductCategories.create({
          data: { name: catName, isActive: true, createdBy: userId },
          select: { id: true, name: true },
        });
        categoryMap.set(created.name.toLowerCase(), created.id);
      } catch {
        // Ignore race/duplicate; re-check lookup below.
      }
    }
  }

  data.forEach((row, index) => {
    const rowNum = index + 2;
    const sku = row.sku?.trim() || null;
    const existing = sku ? existingBySku.get(sku.toLowerCase()) : undefined;

    if (sku) {
      const skuLower = sku.toLowerCase();
      if (seenSkus.has(skuLower)) {
        pushError(rowNum, "sku", `duplicate SKU "${sku}" in file`);
        return;
      }
      if (existing && duplicateMode === "skip") {
        pushError(rowNum, "sku", `SKU "${sku}" already exists`);
        return;
      }
      seenSkus.add(skuLower);
    }

    // For new rows, all required fields must be present.
    // For updates, blank cells must NOT erase existing data.
    if (!existing) {
      const missing = REQUIRED_FIELDS.filter((f) => !row[f]?.trim());
      if (missing.length > 0) {
        pushError(rowNum, missing[0], `missing required fields: ${missing.join(", ")}`);
        return;
      }
    }

    const typeRaw = row.type?.trim().toUpperCase();
    if (typeRaw && typeRaw !== "PRODUCT" && typeRaw !== "SERVICE") {
      pushError(rowNum, "type", `invalid type "${row.type}" (must be PRODUCT or SERVICE)`);
      return;
    }

    const currencyRaw = row.currency?.trim().toUpperCase();
    if (currencyRaw && !currencyCodes.has(currencyRaw)) {
      pushError(rowNum, "currency", `unknown currency "${row.currency}"`);
      return;
    }

    const parseNonNeg = (col: string, val?: string): number | undefined | null => {
      if (!val?.trim()) return undefined;
      const n = parseFloat(val);
      if (isNaN(n) || n < 0) {
        pushError(rowNum, col, `invalid number "${val}"`);
        return null;
      }
      return n;
    };

    const unitPrice = parseNonNeg("unit_price", row.unit_price);
    if (unitPrice === null) return;
    const unitCost = parseNonNeg("unit_cost", row.unit_cost);
    if (unitCost === null) return;
    const mrp = parseNonNeg("mrp", row.mrp);
    if (mrp === null) return;
    const ptr = parseNonNeg("ptr", row.ptr);
    if (ptr === null) return;

    let taxRate: number | undefined;
    if (row.tax_rate?.trim()) {
      taxRate = parseFloat(row.tax_rate);
      if (isNaN(taxRate) || taxRate < 0 || taxRate > 100) {
        pushError(rowNum, "tax_rate", `invalid tax_rate "${row.tax_rate}" (must be 0-100)`);
        return;
      }
    }

    let categoryId: string | undefined;
    if (row.category?.trim()) {
      categoryId = categoryMap.get(row.category.trim().toLowerCase());
      if (!categoryId && !(autoCreateCategories && previewOnly)) {
        pushError(rowNum, "category", `unknown category "${row.category}"`);
        return;
      }
    }

    const isRecurring = row.is_recurring?.trim().toLowerCase() === "true";
    let billingPeriod: string | undefined;
    if (isRecurring) {
      billingPeriod = row.billing_period?.trim().toUpperCase();
      if (!["MONTHLY", "QUARTERLY", "ANNUALLY", "ONE_TIME"].includes(billingPeriod || "")) {
        pushError(rowNum, "billing_period", "recurring product requires MONTHLY, QUARTERLY, ANNUALLY, or ONE_TIME");
        return;
      }
    }

    const showProvided = Boolean(row.show_on_website?.trim());
    const showOnWebsite = showProvided ? parseShowOnWebsite(row.show_on_website) : false;

    if (existing) {
      // Blank cells NEVER overwrite existing database values.
      const patch: Record<string, any> = { updatedBy: userId };
      if (row.name?.trim()) patch.name = row.name.trim();
      if (typeRaw) patch.type = typeRaw;
      if (currencyRaw) patch.currency = currencyRaw;
      if (unitPrice !== undefined) patch.unit_price = unitPrice;
      if (unitCost !== undefined) patch.unit_cost = unitCost;
      if (taxRate !== undefined) patch.tax_rate = taxRate;
      if (mrp !== undefined) patch.mrp = mrp;
      if (ptr !== undefined) patch.ptr = ptr;
      if (categoryId) patch.categoryId = categoryId;
      if (row.description?.trim()) patch.description = row.description.trim();
      if (row.short_description?.trim()) patch.short_description = row.short_description.trim();
      if (row.unit?.trim()) patch.unit = row.unit.trim();
      if (row.composition?.trim()) patch.composition = row.composition.trim();
      if (row.dosage_form?.trim()) patch.dosage_form = row.dosage_form.trim();
      if (row.strength?.trim()) patch.strength = row.strength.trim();
      if (row.pack_size?.trim()) patch.pack_size = row.pack_size.trim();
      if (row.therapeutic_category?.trim()) patch.therapeutic_category = row.therapeutic_category.trim();
      if (row.hsn_code?.trim()) patch.hsn_code = row.hsn_code.trim();
      if (row.schedule?.trim()) patch.schedule = row.schedule.trim();
      if (row.shelf_life?.trim()) patch.shelf_life = row.shelf_life.trim();
      if (showProvided) {
        patch.show_on_website = showOnWebsite;
        patch.status = showOnWebsite ? "ACTIVE" : "DRAFT";
      }
      const slug = existing.slug || makeUniqueSlug(row.name || sku || "product", usedSlugs);
      if (!existing.slug) patch.slug = slug;

      toUpdate.push({ id: existing.id, data: patch });
      preview.push({
        row: rowNum,
        sku,
        name: row.name?.trim() || sku || "Existing product",
        action: "update",
        showOnWebsite,
        slug,
      });
    } else {
      const slug = makeUniqueSlug(row.name.trim() || sku || "product", usedSlugs);
      toCreate.push({
        name: row.name.trim(),
        description: row.description?.trim() || null,
        short_description: row.short_description?.trim() || null,
        sku,
        slug,
        show_on_website: showOnWebsite,
        type: typeRaw,
        status: showOnWebsite ? "ACTIVE" : "DRAFT",
        unit_price: unitPrice,
        unit_cost: unitCost ?? null,
        currency: currencyRaw,
        tax_rate: taxRate ?? null,
        unit: row.unit?.trim() || null,
        is_recurring: isRecurring,
        billing_period: isRecurring ? billingPeriod : null,
        categoryId: categoryId ?? null,
        composition: row.composition?.trim() || null,
        dosage_form: row.dosage_form?.trim() || null,
        strength: row.strength?.trim() || null,
        pack_size: row.pack_size?.trim() || null,
        therapeutic_category: row.therapeutic_category?.trim() || null,
        mrp: mrp ?? null,
        ptr: ptr ?? null,
        hsn_code: row.hsn_code?.trim() || null,
        schedule: row.schedule?.trim() || null,
        shelf_life: row.shelf_life?.trim() || null,
        createdBy: userId,
        updatedBy: userId,
      });
      preview.push({
        row: rowNum,
        sku,
        name: row.name.trim(),
        action: "create",
        showOnWebsite,
        slug,
      });
    }
  });

  if (previewOnly) {
    return {
      imported: toCreate.length,
      updated: toUpdate.length,
      skipped: errors.length,
      errors,
      issues,
      preview,
    };
  }

  if (toCreate.length > 0) {
    await prismadb.crm_Products.createMany({
      data: toCreate,
      skipDuplicates: true,
    });
  }

  let updatedCount = 0;
  for (const item of toUpdate) {
    await prismadb.crm_Products.update({
      where: { id: item.id },
      data: item.data,
    });
    updatedCount++;
  }

  if (toCreate.length > 0 || updatedCount > 0) {
    await writeAuditLog({
      entityType: "product",
      entityId: "bulk_import",
      action: "imported",
      changes: [
        { field: "created", old: null, new: toCreate.length },
        { field: "updated", old: null, new: updatedCount },
      ],
      userId,
    });
  }

  // Clear both CRM and public website caches after import.
  revalidatePath("/[locale]/(routes)/crm/products", "page");
  revalidatePath("/[locale]/(routes)/admin/website/products", "page");
  revalidatePath("/[locale]/(site)/products", "page");
  revalidatePath("/[locale]/(site)", "page");

  return {
    imported: toCreate.length,
    updated: updatedCount,
    skipped: errors.length,
    errors,
    issues,
  };
}
