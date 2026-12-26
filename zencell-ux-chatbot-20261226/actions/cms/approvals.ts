"use server";

import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { parseSpreadsheetFile } from "@/lib/spreadsheet/parse";
import {
  DEFAULT_APPROVAL_CATEGORIES,
  normalizeApprovalCategory,
  validateApprovalImportRows,
} from "@/lib/approvals";
import { describeDatabaseError, isMissingSchemaError } from "@/lib/prisma-errors";
import { runInTransaction } from "@/lib/prisma-tx";
import { revalidateApprovalPaths } from "@/lib/orders/task-revalidate";

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
const MAX_IMPORT_ROWS = 1000;

const approvalSchema = z.object({
  id: z.string().uuid().optional(),
  product_code: z.string().trim().max(120).optional().nullable(),
  product_name: z.string().trim().max(250).optional().nullable(),
  brand_name: z.string().trim().max(200).optional().nullable(),
  generic_name: z.string().trim().max(250).optional().nullable(),
  category: z.string().trim().min(1, "Category is required").max(80),
  category_label: z.string().trim().max(120).optional().nullable(),
  composition: z.string().trim().min(1, "Composition is required").max(400),
  strength: z.string().trim().max(120).optional().nullable(),
  form: z.string().trim().max(120).optional().nullable(),
  pack_size: z.string().trim().max(120).optional().nullable(),
  manufacturer: z.string().trim().max(200).optional().nullable(),
  mfg_licence_ref: z.string().trim().max(200).optional().nullable(),
  approval_ref: z.string().trim().max(200).optional().nullable(),
  approval_date: z.string().optional().nullable(),
  validity_date: z.string().optional().nullable(),
  approval_status: z.string().trim().max(80).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  publish_status: z.enum(["DRAFT", "PUBLISHED"]).optional(),
  owner_verified: z.boolean().optional(),
  sort_order: z.coerce.number().int().min(0).max(9999).optional(),
});

const clean = (v?: string | null) => {
  const s = (v ?? "").trim();
  return s ? s : null;
};

/**
 * Public query: strictly returns ONLY rows that are PUBLISHED and owner-verified.
 */
export async function getPublishedApprovals(filters?: { category?: string; search?: string }) {
  try {
    const db = prismadb as any;
    if (!db.web_Approvals?.findMany) return [];
    const where: Record<string, unknown> = {
      publish_status: "PUBLISHED",
      owner_verified: true,
    };
    if (filters?.category) {
      where.category = normalizeApprovalCategory(filters.category);
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim();
      where.OR = [
        { composition: { contains: q, mode: "insensitive" } },
        { strength: { contains: q, mode: "insensitive" } },
        { form: { contains: q, mode: "insensitive" } },
        { approval_ref: { contains: q, mode: "insensitive" } },
      ];
    }
    return await db.web_Approvals.findMany({
      where,
      orderBy: [{ sort_order: "asc" }, { composition: "asc" }],
      take: 500,
      select: {
        id: true,
        category: true,
        category_label: true,
        composition: true,
        strength: true,
        form: true,
        pack_size: true,
        approval_ref: true,
        approval_status: true,
      },
    });
  } catch (err) {
    if (isMissingSchemaError(err)) return [];
    console.error("[GET_PUBLISHED_APPROVALS]", err);
    throw err;
  }
}

export async function getPublishedCustomCategories(): Promise<Array<{ key: string; label: string }>> {
  try {
    const db = prismadb as any;
    if (!db.web_Approvals?.findMany) return [];
    const defaults = new Set(DEFAULT_APPROVAL_CATEGORIES.map((c) => c.key));
    const rows = await db.web_Approvals.findMany({
      where: { publish_status: "PUBLISHED", owner_verified: true },
      select: { category: true, category_label: true },
      distinct: ["category"],
    });
    return (rows as Array<{ category: string; category_label: string | null }>)
      .filter((r) => !defaults.has(r.category))
      .map((r) => ({
        key: r.category,
        label: r.category_label || r.category.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      }));
  } catch (err) {
    if (isMissingSchemaError(err)) return [];
    console.error("[GET_PUBLISHED_CUSTOM_CATEGORIES]", err);
    throw err;
  }
}

export async function listApprovalsAdmin() {
  try {
    await requireRole(["admin", "manager"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized", data: [], migrationRequired: false };
    if (e instanceof AuthorizationError) return { error: "Forbidden", data: [], migrationRequired: false };
    throw e;
  }
  try {
    const db = prismadb as any;
    if (!db.web_Approvals?.findMany) return { data: [], migrationRequired: true };
    const rows = await db.web_Approvals.findMany({
      orderBy: [{ category: "asc" }, { sort_order: "asc" }, { composition: "asc" }],
      take: 1500,
    });
    return { data: rows, migrationRequired: false };
  } catch (err) {
    if (isMissingSchemaError(err)) return { data: [], migrationRequired: true };
    console.error("[LIST_APPROVALS_ADMIN]", err);
    return { error: describeDatabaseError(err, "Failed to load approval list"), data: [], migrationRequired: false };
  }
}

export async function listApprovalImportLogs() {
  try {
    await requireRole(["admin", "manager"]);
  } catch {
    return [];
  }
  try {
    const db = prismadb as any;
    if (!db.web_ApprovalImportLogs?.findMany) return [];
    return await db.web_ApprovalImportLogs.findMany({
      orderBy: { uploaded_at: "desc" },
      take: 50,
    });
  } catch {
    return [];
  }
}

export async function upsertApproval(raw: z.input<typeof approvalSchema>) {
  let actor;
  try {
    actor = await requireRole(["admin", "manager"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  const parsed = approvalSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Invalid approval entry" };
  const d = parsed.data;
  const isAdmin = actor.role === "admin";

  // Managers can only save DRAFT and unverified entries; only admin can publish or verify.
  const publish_status = isAdmin && d.publish_status === "PUBLISHED" ? "PUBLISHED" : "DRAFT";
  const owner_verified = isAdmin ? Boolean(d.owner_verified) : false;

  const category = normalizeApprovalCategory(d.category);
  if (!category) return { error: "Invalid category name" };

  try {
    const db = prismadb as any;
    const payload: Record<string, unknown> = {
      product_code: clean(d.product_code),
      product_name: clean(d.product_name),
      brand_name: clean(d.brand_name),
      generic_name: clean(d.generic_name),
      category,
      category_label: clean(d.category_label),
      composition: d.composition.trim(),
      strength: clean(d.strength),
      form: clean(d.form),
      pack_size: clean(d.pack_size),
      manufacturer: clean(d.manufacturer),
      mfg_licence_ref: clean(d.mfg_licence_ref),
      approval_ref: clean(d.approval_ref),
      approval_date: d.approval_date ? new Date(d.approval_date) : null,
      validity_date: d.validity_date ? new Date(d.validity_date) : null,
      approval_status: clean(d.approval_status) || "Approved",
      notes: clean(d.notes),
      publish_status,
      owner_verified,
      ...(owner_verified
        ? { verified_by: actor.id, verified_at: new Date(), approved_by: actor.id, approved_at: new Date() }
        : { verified_by: null, verified_at: null }),
      sort_order: d.sort_order ?? 0,
      updatedBy: actor.id,
    };

    const row = d.id
      ? await db.web_Approvals.update({ where: { id: d.id }, data: payload })
      : await db.web_Approvals.create({ data: { ...payload, createdBy: actor.id } });

    await writeAuditLog({
      entityType: "web_page",
      entityId: row.id,
      action: d.id ? "updated" : "created",
      changes: null,
      userId: actor.id,
    }).catch(() => undefined);

    revalidateApprovalPaths();
    return { data: row };
  } catch (err) {
    console.error("[UPSERT_APPROVAL]", err);
    return { error: "Failed to save approval entry" };
  }
}

export async function deleteApproval(id: string) {
  let actor;
  try {
    actor = await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  try {
    const db = prismadb as any;
    await db.web_Approvals.delete({ where: { id } });
    await writeAuditLog({
      entityType: "web_page",
      entityId: id,
      action: "deleted",
      changes: null,
      userId: actor.id,
    }).catch(() => undefined);
    revalidateApprovalPaths();
    return { ok: true };
  } catch (err) {
    console.error("[DELETE_APPROVAL]", err);
    return { error: "Failed to delete approval entry" };
  }
}

/**
 * Bulk actions for Product Approval List:
 * APPROVE, REJECT (reason required), HOLD (reason required), ACTIVATE (only verified/approved records become LIVE).
 */
export async function bulkUpdateApprovalsStatus(raw: {
  ids: string[];
  action: "APPROVE" | "REJECT" | "HOLD" | "ACTIVATE";
  reason?: string | null;
}) {
  let actor;
  try {
    actor = await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  const ids = Array.from(new Set((raw.ids ?? []).filter(Boolean)));
  if (ids.length === 0) return { error: "Select at least one product approval record." };

  const reason = raw.reason?.trim() || null;
  if ((raw.action === "REJECT" || raw.action === "HOLD") && !reason) {
    return { error: `Reason is mandatory for bulk ${raw.action.toLowerCase()}.` };
  }

  try {
    const now = new Date();
    const result = await runInTransaction(async (tx) => {
      if (raw.action === "APPROVE") {
        return tx.web_Approvals.updateMany({
          where: { id: { in: ids } },
          data: {
            approval_status: "APPROVED",
            owner_verified: true,
            verified_by: actor.id,
            verified_at: now,
            approved_by: actor.id,
            approved_at: now,
            rejection_reason: null,
            hold_reason: null,
            updatedBy: actor.id,
          },
        });
      }
      if (raw.action === "REJECT") {
        return tx.web_Approvals.updateMany({
          where: { id: { in: ids } },
          data: {
            approval_status: "REJECTED",
            publish_status: "DRAFT",
            owner_verified: false,
            is_active: false,
            rejection_reason: reason,
            updatedBy: actor.id,
          },
        });
      }
      if (raw.action === "HOLD") {
        return tx.web_Approvals.updateMany({
          where: { id: { in: ids } },
          data: {
            approval_status: "ON_HOLD",
            publish_status: "DRAFT",
            is_active: false,
            hold_reason: reason,
            updatedBy: actor.id,
          },
        });
      }
      // ACTIVATE: ONLY already-approved & owner-verified records may become LIVE
      return tx.web_Approvals.updateMany({
        where: {
          id: { in: ids },
          owner_verified: true,
          approval_status: { in: ["APPROVED", "Approved"] },
        },
        data: {
          is_active: true,
          publish_status: "PUBLISHED",
          updatedBy: actor.id,
        },
      });
    });

    await writeAuditLog({
      entityType: "web_page",
      entityId: ids[0],
      action: "updated",
      changes: [
        { field: "bulk_action", old: null, new: raw.action },
        { field: "count", old: null, new: result.count },
        ...(reason ? [{ field: "reason", old: null, new: reason }] : []),
      ],
      userId: actor.id,
    }).catch(() => undefined);

    revalidateApprovalPaths();
    return {
      ok: true,
      updated: result.count,
      skipped: ids.length - result.count,
    };
  } catch (err) {
    console.error("[BULK_UPDATE_APPROVALS]", err);
    return { error: "Bulk update failed." };
  }
}

export async function importApprovalsFromSpreadsheet(formData: FormData) {
  let actor;
  try {
    actor = await requireRole(["admin", "manager"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  const file = formData.get("file");
  const previewOnly = String(formData.get("previewOnly") ?? "false") === "true";
  const selectedRowsRaw = formData.get("selectedRows");
  const selectedRowSet: Set<number> | null =
    typeof selectedRowsRaw === "string" && selectedRowsRaw.trim()
      ? new Set(
          selectedRowsRaw
            .split(",")
            .map((v) => Number(v.trim()))
            .filter((n) => Number.isFinite(n))
        )
      : null;

  if (!(file instanceof File)) return { error: "Please select an .xlsx or .csv file." };
  if (file.size > MAX_IMPORT_BYTES) return { error: "File exceeds 5 MB limit." };
  const lower = file.name.toLowerCase();
  if (!lower.endsWith(".xlsx") && !lower.endsWith(".csv")) {
    return { error: "Only .xlsx and .csv files are supported." };
  }

  try {
    const records = await parseSpreadsheetFile(file);
    if (records.length === 0) return { error: "Spreadsheet is empty." };
    if (records.length > MAX_IMPORT_ROWS) {
      return { error: `Maximum ${MAX_IMPORT_ROWS} rows per import.` };
    }

    const db = prismadb as any;
    const existingRows = db.web_Approvals?.findMany
      ? await db.web_Approvals
          .findMany({
            select: {
              product_code: true,
              approval_ref: true,
              composition: true,
              strength: true,
            },
            take: 5000,
          })
          .catch(() => [])
      : [];

    const existingKeys = {
      productCodes: new Set<string>(
        existingRows
          .map((r: any) => (r.product_code || "").trim().toLowerCase())
          .filter(Boolean)
      ),
      approvalRefs: new Set<string>(
        existingRows
          .map((r: any) => (r.approval_ref || "").trim().toLowerCase())
          .filter(Boolean)
      ),
      compositionStrength: new Set<string>(
        existingRows
          .map((r: any) =>
            r.composition
              ? `${String(r.composition).trim().toLowerCase()}|${String(r.strength || "").trim().toLowerCase()}`
              : ""
          )
          .filter(Boolean)
      ),
    };

    const { valid, errors, allRows, summary } = validateApprovalImportRows(records, existingKeys);
    if (previewOnly) {
      return {
        ok: true,
        previewOnly: true,
        validCount: valid.length,
        errors,
        sample: valid.slice(0, 10),
        allRows,
        summary,
      };
    }

    const rowsToImport = selectedRowSet
      ? valid.filter((r) => selectedRowSet.has(r.rowNumber))
      : valid;

    let imported = 0;
    let failed = 0;
    let importLogId: string | null = null;

    await runInTransaction(async (tx) => {
      if (tx.web_ApprovalImportLogs?.create) {
        const logRow = await tx.web_ApprovalImportLogs.create({
          data: {
            filename: file.name,
            uploaded_by: actor.id,
            total_rows: summary.total,
            valid_rows: summary.valid,
            duplicate_rows: summary.duplicates,
            invalid_rows: summary.invalid,
            imported_rows: 0,
            failed_rows: errors.length,
            error_details: errors.slice(0, 200),
            status: "IN_PROGRESS",
          },
          select: { id: true },
        });
        importLogId = logRow.id;
      }

      for (const row of rowsToImport) {
        try {
          await tx.web_Approvals.create({
            data: {
              product_code: row.product_code,
              product_name: row.product_name,
              brand_name: row.brand_name,
              generic_name: row.generic_name,
              category: row.category,
              composition: row.composition,
              strength: row.strength,
              form: row.form,
              pack_size: row.pack_size,
              manufacturer: row.manufacturer,
              mfg_licence_ref: row.mfg_licence_ref,
              approval_ref: row.approval_ref,
              approval_date: row.approval_date ? new Date(row.approval_date) : null,
              validity_date: row.validity_date ? new Date(row.validity_date) : null,
              approval_status: row.approval_status,
              notes: row.notes,
              // Safety: imported rows ALWAYS start as DRAFT, unverified, and inactive.
              publish_status: "DRAFT",
              owner_verified: false,
              is_active: false,
              import_log_id: importLogId,
              createdBy: actor.id,
              updatedBy: actor.id,
            },
          });
          imported++;
        } catch {
          failed++;
        }
      }

      if (importLogId && tx.web_ApprovalImportLogs?.update) {
        await tx.web_ApprovalImportLogs.update({
          where: { id: importLogId },
          data: {
            imported_rows: imported,
            failed_rows: failed + summary.invalid + summary.duplicates,
            status: failed > 0 ? "COMPLETED_WITH_ERRORS" : "COMPLETED",
          },
        });
      }
    });

    revalidateApprovalPaths();
    return {
      ok: true,
      imported,
      failed,
      errors,
      summary,
      importLogId,
    };
  } catch (err) {
    console.error("[IMPORT_APPROVALS]", err);
    return { error: "Failed to parse or import spreadsheet." };
  }
}
