"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { requirePermission, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { canEditFormulation } from "@/lib/erp/stock-math";
import { serializeDecimals, serializeDecimalsList } from "@/lib/serialize-decimals";
import { describeDatabaseError, isMissingSchemaError } from "@/lib/prisma-errors";

const lineSchema = z.object({
  materialId: z.string().uuid(),
  kind: z.enum(["RM", "PM"]),
  quantity: z.coerce.number().positive("Line quantity must be greater than 0"),
  uomId: z.string().uuid(),
  wastagePct: z.coerce.number().min(0).max(100).default(0),
  notes: z.string().trim().max(400).optional().nullable(),
});

const createFormulaSchema = z.object({
  productId: z.string().uuid(),
  standardBatchSize: z.coerce.number().positive("Standard batch size must be positive"),
  uomId: z.string().uuid(),
  effectiveDate: z.string().optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
  lines: z.array(lineSchema).min(1, "Add at least one RM or PM line"),
});

const updateFormulaSchema = z.object({
  id: z.string().uuid(),
  standardBatchSize: z.coerce.number().positive(),
  uomId: z.string().uuid(),
  effectiveDate: z.string().optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
  lines: z.array(lineSchema).min(1),
});

export async function listFormulations(productId?: string) {
  try {
    await requirePermission("formulations", "view");
  } catch (e) {
    if (e instanceof AuthenticationError) return { state: "error" as const, data: [], error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { state: "error" as const, data: [], error: "Forbidden" };
    throw e;
  }

  try {
    const rows = await prismadb.erp_Formulations.findMany({
      where: productId ? { productId } : undefined,
      include: {
        product: { select: { id: true, name: true, sku: true, dosage_form: true, strength: true } },
        uom: { select: { id: true, code: true, name: true } },
        lines: {
          orderBy: { sortOrder: "asc" },
          include: {
            material: { select: { id: true, code: true, name: true, kind: true } },
            uom: { select: { id: true, code: true } },
          },
        },
      },
      orderBy: [{ productId: "asc" }, { versionNumber: "desc" }],
    });
    return { state: "ok" as const, data: serializeDecimalsList(rows) };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    console.error("[LIST_FORMULATIONS]", err);
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load formulations") };
  }
}

export async function createFormulation(raw: z.input<typeof createFormulaSchema>) {
  let actor;
  try {
    actor = await requirePermission("formulations", "create");
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }
  const parsed = createFormulaSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid formulation" };
  }
  const d = parsed.data;
  try {
    const created = await prismadb.$transaction(async (tx) => {
      const latest = await tx.erp_Formulations.findFirst({
        where: { productId: d.productId },
        orderBy: { versionNumber: "desc" },
        select: { versionNumber: true },
      });
      const versionNumber = (latest?.versionNumber ?? 0) + 1;
      return tx.erp_Formulations.create({
        data: {
          productId: d.productId,
          versionNumber,
          status: "DRAFT",
          standardBatchSize: d.standardBatchSize,
          uomId: d.uomId,
          effectiveDate: d.effectiveDate ? new Date(d.effectiveDate) : null,
          notes: d.notes || null,
          createdBy: actor.id,
          updatedBy: actor.id,
          lines: {
            create: d.lines.map((l, idx) => ({
              materialId: l.materialId,
              kind: l.kind,
              quantity: l.quantity,
              uomId: l.uomId,
              wastagePct: l.wastagePct,
              sortOrder: idx,
              notes: l.notes || null,
            })),
          },
        },
      });
    });
    await writeAuditLog({
      entityType: "formulation",
      entityId: created.id,
      action: "created",
      changes: [{ field: "versionNumber", old: null, new: created.versionNumber }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/formulations", "page");
    return { ok: true as const, data: serializeDecimals(created) };
  } catch (err) {
    console.error("[CREATE_FORMULATION]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to create formulation") };
  }
}

export async function updateFormulation(raw: z.input<typeof updateFormulaSchema>) {
  let actor;
  try {
    actor = await requirePermission("formulations", "edit");
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }
  const parsed = updateFormulaSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid formulation" };
  }
  const d = parsed.data;
  try {
    const updated = await prismadb.$transaction(async (tx) => {
      const existing = await tx.erp_Formulations.findUnique({ where: { id: d.id } });
      if (!existing) throw new Error("NOT_FOUND");
      if (!canEditFormulation(existing.status)) {
        throw new Error("READ_ONLY");
      }
      await tx.erp_FormulationLines.deleteMany({ where: { formulationId: d.id } });
      return tx.erp_Formulations.update({
        where: { id: d.id },
        data: {
          standardBatchSize: d.standardBatchSize,
          uomId: d.uomId,
          effectiveDate: d.effectiveDate ? new Date(d.effectiveDate) : null,
          notes: d.notes || null,
          updatedBy: actor.id,
          lines: {
            create: d.lines.map((l, idx) => ({
              materialId: l.materialId,
              kind: l.kind,
              quantity: l.quantity,
              uomId: l.uomId,
              wastagePct: l.wastagePct,
              sortOrder: idx,
              notes: l.notes || null,
            })),
          },
        },
      });
    });
    await writeAuditLog({
      entityType: "formulation",
      entityId: updated.id,
      action: "updated",
      changes: [{ field: "standardBatchSize", old: null, new: d.standardBatchSize }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/formulations", "page");
    return { ok: true as const, data: serializeDecimals(updated) };
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return { ok: false as const, error: "Formulation not found." };
    }
    if (err instanceof Error && err.message === "READ_ONLY") {
      return {
        ok: false as const,
        error: "Approved or retired formulations are read-only. Create a new version with a reason instead.",
      };
    }
    console.error("[UPDATE_FORMULATION]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to update formulation") };
  }
}

export async function submitFormulationForReview(id: string) {
  let actor;
  try {
    actor = await requirePermission("formulations", "edit");
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }
  try {
    const existing = await prismadb.erp_Formulations.findUnique({ where: { id } });
    if (!existing) return { ok: false as const, error: "Formulation not found." };
    if (existing.status !== "DRAFT") {
      return { ok: false as const, error: "Only Draft formulations can be submitted for review." };
    }
    await prismadb.erp_Formulations.update({
      where: { id },
      data: { status: "IN_REVIEW", updatedBy: actor.id },
    });
    await writeAuditLog({
      entityType: "formulation",
      entityId: id,
      action: "updated",
      changes: [{ field: "status", old: "DRAFT", new: "IN_REVIEW" }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/formulations", "page");
    return { ok: true as const };
  } catch (err) {
    console.error("[SUBMIT_FORMULATION_REVIEW]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to submit formulation") };
  }
}

/**
 * QA-only approval (enforced via requirePermission("formulations", "approve")).
 * Never auto-approved; requires named QA approver + timestamp.
 */
export async function approveFormulation(id: string) {
  let actor;
  try {
    actor = await requirePermission("formulations", "approve");
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) {
      return { ok: false as const, error: "Only authorized QA department staff can approve formulations." };
    }
    throw e;
  }
  try {
    await prismadb.$transaction(async (tx) => {
      const existing = await tx.erp_Formulations.findUnique({ where: { id } });
      if (!existing) throw new Error("NOT_FOUND");
      if (existing.status === "APPROVED" || existing.status === "RETIRED") {
        throw new Error("INVALID_STATUS");
      }
      await tx.erp_Formulations.update({
        where: { id },
        data: {
          status: "APPROVED",
          approvedBy: actor.id,
          approvedAt: new Date(),
          updatedBy: actor.id,
        },
      });
    });
    await writeAuditLog({
      entityType: "formulation",
      entityId: id,
      action: "updated",
      changes: [{ field: "status", old: "IN_REVIEW", new: "APPROVED" }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/formulations", "page");
    return { ok: true as const };
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return { ok: false as const, error: "Formulation not found." };
    }
    if (err instanceof Error && err.message === "INVALID_STATUS") {
      return { ok: false as const, error: "Formulation is already approved or retired." };
    }
    console.error("[APPROVE_FORMULATION]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to approve formulation") };
  }
}

export async function createFormulationRevision(params: { id: string; reason: string }) {
  let actor;
  try {
    actor = await requirePermission("formulations", "create");
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }
  const reason = params.reason?.trim();
  if (!reason) {
    return { ok: false as const, error: "A revision reason is required to create a new formulation version." };
  }
  try {
    const created = await prismadb.$transaction(async (tx) => {
      const source = await tx.erp_Formulations.findUnique({
        where: { id: params.id },
        include: { lines: { orderBy: { sortOrder: "asc" } } },
      });
      if (!source) throw new Error("NOT_FOUND");
      const latest = await tx.erp_Formulations.findFirst({
        where: { productId: source.productId },
        orderBy: { versionNumber: "desc" },
        select: { versionNumber: true },
      });
      const nextVersion = (latest?.versionNumber ?? source.versionNumber) + 1;
      return tx.erp_Formulations.create({
        data: {
          productId: source.productId,
          versionNumber: nextVersion,
          status: "DRAFT",
          standardBatchSize: source.standardBatchSize,
          uomId: source.uomId,
          effectiveDate: source.effectiveDate,
          revisionReason: reason,
          parentId: source.id,
          notes: source.notes,
          createdBy: actor.id,
          updatedBy: actor.id,
          lines: {
            create: source.lines.map((l, idx) => ({
              materialId: l.materialId,
              kind: l.kind,
              quantity: l.quantity,
              uomId: l.uomId,
              wastagePct: l.wastagePct,
              sortOrder: idx,
              notes: l.notes,
            })),
          },
        },
      });
    });
    await writeAuditLog({
      entityType: "formulation",
      entityId: created.id,
      action: "created",
      changes: [
        { field: "parentId", old: null, new: params.id },
        { field: "revisionReason", old: null, new: reason },
      ],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/formulations", "page");
    return { ok: true as const, data: serializeDecimals(created) };
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return { ok: false as const, error: "Source formulation not found." };
    }
    console.error("[CREATE_FORMULATION_REVISION]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to create revision") };
  }
}
