"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { requirePermission, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { serializeDecimalsList } from "@/lib/serialize-decimals";
import { describeDatabaseError, isMissingSchemaError } from "@/lib/prisma-errors";

const uomSchema = z.object({
  id: z.string().uuid().optional(),
  code: z.string().trim().min(1).max(20).regex(/^[A-Z0-9_-]+$/),
  name: z.string().trim().min(1).max(100),
  dimension: z.enum(["MASS", "VOLUME", "COUNT", "LENGTH", "OTHER"]),
  factorToBase: z.coerce.number().positive("Conversion factor must be greater than 0"),
  isBase: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

const supplierSchema = z.object({
  id: z.string().uuid().optional(),
  code: z.string().trim().min(1).max(40).regex(/^[A-Z0-9_-]+$/),
  name: z.string().trim().min(1).max(200),
  contactName: z.string().trim().max(120).optional().nullable(),
  email: z.string().trim().email().max(200).optional().nullable().or(z.literal("")),
  phone: z.string().trim().max(40).optional().nullable(),
  gstin: z.string().trim().max(30).optional().nullable(),
  drugLicenseNo: z.string().trim().max(100).optional().nullable(),
  address: z.string().trim().max(1000).optional().nullable(),
  isActive: z.boolean().default(true),
});

const materialSchema = z.object({
  id: z.string().uuid().optional(),
  code: z.string().trim().min(1).max(60).regex(/^[A-Z0-9_-]+$/),
  name: z.string().trim().min(1).max(200),
  kind: z.enum(["RM", "PM"]),
  uomId: z.string().uuid(),
  specRef: z.string().trim().max(200).optional().nullable(),
  artworkRef: z.string().trim().max(200).optional().nullable(),
  storageCondition: z.string().trim().max(200).optional().nullable(),
  reorderLevel: z.coerce.number().nonnegative().optional().nullable(),
  isActive: z.boolean().default(true),
});

export async function listUoms() {
  try {
    await requirePermission("masters", "view");
  } catch (e) {
    if (e instanceof AuthenticationError) return { state: "error" as const, data: [], error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { state: "error" as const, data: [], error: "Forbidden" };
    throw e;
  }
  try {
    const rows = await prismadb.erp_UnitsOfMeasure.findMany({
      orderBy: [{ dimension: "asc" }, { code: "asc" }],
    });
    return { state: "ok" as const, data: serializeDecimalsList(rows) };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    console.error("[LIST_UOMS]", err);
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load units") };
  }
}

export async function upsertUom(raw: z.input<typeof uomSchema>) {
  let actor;
  try {
    actor = await requirePermission("masters", "create");
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }
  const parsed = uomSchema.safeParse({ ...raw, code: String(raw.code || "").trim().toUpperCase() });
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid unit data" };
  }
  const d = parsed.data;
  try {
    const row = d.id
      ? await prismadb.erp_UnitsOfMeasure.update({
          where: { id: d.id },
          data: {
            code: d.code,
            name: d.name,
            dimension: d.dimension,
            factorToBase: d.factorToBase,
            isBase: d.isBase,
            isActive: d.isActive,
          },
        })
      : await prismadb.erp_UnitsOfMeasure.create({
          data: {
            code: d.code,
            name: d.name,
            dimension: d.dimension,
            factorToBase: d.factorToBase,
            isBase: d.isBase,
            isActive: d.isActive,
          },
        });
    await writeAuditLog({
      entityType: "uom",
      entityId: row.id,
      action: d.id ? "updated" : "created",
      changes: [{ field: "code", old: null, new: d.code }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/masters", "page");
    return { ok: true as const, data: row };
  } catch (err) {
    console.error("[UPSERT_UOM]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to save unit") };
  }
}

export async function listSuppliers() {
  try {
    await requirePermission("masters", "view");
  } catch (e) {
    if (e instanceof AuthenticationError) return { state: "error" as const, data: [], error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { state: "error" as const, data: [], error: "Forbidden" };
    throw e;
  }
  try {
    const rows = await prismadb.erp_Suppliers.findMany({ orderBy: { name: "asc" } });
    return { state: "ok" as const, data: rows };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    console.error("[LIST_SUPPLIERS]", err);
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load suppliers") };
  }
}

export async function upsertSupplier(raw: z.input<typeof supplierSchema>) {
  let actor;
  try {
    actor = await requirePermission("masters", "create");
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }
  const parsed = supplierSchema.safeParse({ ...raw, code: String(raw.code || "").trim().toUpperCase() });
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid supplier data" };
  }
  const d = parsed.data;
  try {
    const row = d.id
      ? await prismadb.erp_Suppliers.update({
          where: { id: d.id },
          data: {
            code: d.code,
            name: d.name,
            contactName: d.contactName || null,
            email: d.email || null,
            phone: d.phone || null,
            gstin: d.gstin || null,
            drugLicenseNo: d.drugLicenseNo || null,
            address: d.address || null,
            isActive: d.isActive,
            updatedBy: actor.id,
          },
        })
      : await prismadb.erp_Suppliers.create({
          data: {
            code: d.code,
            name: d.name,
            contactName: d.contactName || null,
            email: d.email || null,
            phone: d.phone || null,
            gstin: d.gstin || null,
            drugLicenseNo: d.drugLicenseNo || null,
            address: d.address || null,
            isActive: d.isActive,
            createdBy: actor.id,
            updatedBy: actor.id,
          },
        });
    await writeAuditLog({
      entityType: "supplier",
      entityId: row.id,
      action: d.id ? "updated" : "created",
      changes: [{ field: "code", old: null, new: d.code }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/masters", "page");
    return { ok: true as const, data: row };
  } catch (err) {
    console.error("[UPSERT_SUPPLIER]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to save supplier") };
  }
}

export async function listMaterials(kind?: "RM" | "PM") {
  try {
    await requirePermission("masters", "view");
  } catch (e) {
    if (e instanceof AuthenticationError) return { state: "error" as const, data: [], error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { state: "error" as const, data: [], error: "Forbidden" };
    throw e;
  }
  try {
    const rows = await prismadb.erp_Materials.findMany({
      where: kind ? { kind } : undefined,
      include: { uom: { select: { id: true, code: true, name: true, dimension: true, factorToBase: true } } },
      orderBy: [{ kind: "asc" }, { code: "asc" }],
    });
    return { state: "ok" as const, data: serializeDecimalsList(rows) };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    console.error("[LIST_MATERIALS]", err);
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load materials") };
  }
}

export async function upsertMaterial(raw: z.input<typeof materialSchema>) {
  let actor;
  try {
    actor = await requirePermission("masters", "create");
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }
  const parsed = materialSchema.safeParse({ ...raw, code: String(raw.code || "").trim().toUpperCase() });
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid material data" };
  }
  const d = parsed.data;
  try {
    const row = d.id
      ? await prismadb.erp_Materials.update({
          where: { id: d.id },
          data: {
            code: d.code,
            name: d.name,
            kind: d.kind,
            uomId: d.uomId,
            specRef: d.specRef || null,
            artworkRef: d.artworkRef || null,
            storageCondition: d.storageCondition || null,
            reorderLevel: d.reorderLevel ?? null,
            isActive: d.isActive,
            updatedBy: actor.id,
          },
        })
      : await prismadb.erp_Materials.create({
          data: {
            code: d.code,
            name: d.name,
            kind: d.kind,
            uomId: d.uomId,
            specRef: d.specRef || null,
            artworkRef: d.artworkRef || null,
            storageCondition: d.storageCondition || null,
            reorderLevel: d.reorderLevel ?? null,
            isActive: d.isActive,
            createdBy: actor.id,
            updatedBy: actor.id,
          },
        });
    await writeAuditLog({
      entityType: "material",
      entityId: row.id,
      action: d.id ? "updated" : "created",
      changes: [{ field: "code", old: null, new: d.code }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/masters", "page");
    return { ok: true as const, data: serializeDecimalsList([row])[0] };
  } catch (err) {
    console.error("[UPSERT_MATERIAL]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to save material") };
  }
}
