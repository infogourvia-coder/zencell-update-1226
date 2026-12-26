"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { requirePermission, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { nextSeriesNumber } from "@/lib/number-series";
import { canEditQualitySpec, validateQaDispositionRequest } from "@/lib/erp/quality-gates";
import { serializeDecimalsList } from "@/lib/serialize-decimals";
import { describeDatabaseError, isMissingSchemaError } from "@/lib/prisma-errors";

const specParamSchema = z.object({
  parameterName: z.string().trim().min(1, "Parameter name is required").max(160),
  methodRef: z.string().trim().max(160).optional().nullable(),
  limitText: z.string().trim().max(240).optional().nullable(),
  unit: z.string().trim().max(40).optional().nullable(),
});

const createSpecSchema = z.object({
  code: z.string().trim().min(1, "Specification code is required").max(60),
  title: z.string().trim().min(1, "Title is required").max(200),
  specType: z.enum(["INCOMING", "IN_PROCESS", "FINISHED_PRODUCT"]),
  productId: z.string().uuid().optional().nullable().or(z.literal("")),
  materialId: z.string().uuid().optional().nullable().or(z.literal("")),
  effectiveDate: z.string().optional().nullable(),
  notes: z.string().trim().max(1500).optional().nullable(),
  parameters: z.array(specParamSchema).min(1, "Add at least one specification parameter"),
});

const createInspectionSchema = z.object({
  inspectionType: z.enum(["INCOMING", "IN_PROCESS", "FINISHED_PRODUCT"]),
  specId: z.string().uuid().optional().nullable().or(z.literal("")),
  lotId: z.string().uuid().optional().nullable().or(z.literal("")),
  batchId: z.string().uuid().optional().nullable().or(z.literal("")),
  resultRemarks: z.string().trim().max(1000).optional().nullable(),
  results: z
    .array(
      z.object({
        parameterName: z.string().trim().min(1).max(160),
        limitText: z.string().trim().max(240).optional().nullable(),
        actualValue: z.string().trim().max(240).optional().nullable(),
        status: z.enum(["PENDING", "PASS", "FAIL"]).default("PENDING"),
        remarks: z.string().trim().max(500).optional().nullable(),
      })
    )
    .default([]),
});

const reviewInspectionSchema = z.object({
  inspectionId: z.string().uuid(),
  status: z.enum(["UNDER_REVIEW", "PASS", "FAIL"]),
  resultRemarks: z.string().trim().min(1, "Remarks are required for QC inspection review").max(1000),
});

const createDeviationSchema = z.object({
  batchId: z.string().uuid().optional().nullable().or(z.literal("")),
  lotId: z.string().uuid().optional().nullable().or(z.literal("")),
  severity: z.enum(["MINOR", "MAJOR", "CRITICAL"]),
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().min(1, "Description is required").max(2000),
  rootCause: z.string().trim().max(2000).optional().nullable(),
  ownerId: z.string().uuid().optional().nullable().or(z.literal("")),
  dueDate: z.string().optional().nullable(),
});

const closeDeviationSchema = z.object({
  deviationId: z.string().uuid(),
  rootCause: z.string().trim().max(2000).optional().nullable(),
  closureRemarks: z.string().trim().min(1, "Closure remarks are required").max(1500),
});

const createCapaSchema = z.object({
  deviationId: z.string().uuid().optional().nullable().or(z.literal("")),
  actionType: z.enum(["CORRECTIVE", "PREVENTIVE"]).default("CORRECTIVE"),
  actionPlan: z.string().trim().min(1, "Action plan is required").max(2000),
  ownerId: z.string().uuid().optional().nullable().or(z.literal("")),
  dueDate: z.string().optional().nullable(),
});

const updateCapaSchema = z.object({
  capaId: z.string().uuid(),
  status: z.enum(["OPEN", "IN_PROGRESS", "PENDING_REVIEW", "CLOSED"]),
  closureRemarks: z.string().trim().max(1500).optional().nullable(),
});

const batchDispositionSchema = z.object({
  batchId: z.string().uuid(),
  decision: z.enum(["HOLD", "RELEASED", "REJECTED"]),
  remarks: z.string().trim().min(1, "Remarks are mandatory for QA batch disposition").max(1500),
});

function authError(e: unknown) {
  if (e instanceof AuthenticationError) return "Unauthorized";
  if (e instanceof AuthorizationError) return "Forbidden";
  throw e;
}

export async function getQualityLookups() {
  try {
    await requirePermission("qc", "view");
  } catch (e) {
    return { state: "error" as const, error: authError(e) };
  }
  try {
    const [products, materials, lots, batches, staff] = await Promise.all([
      prismadb.crm_Products.findMany({ where: { deletedAt: null }, select: { id: true, name: true, sku: true }, orderBy: { name: "asc" }, take: 200 }),
      prismadb.erp_Materials.findMany({ where: { isActive: true }, select: { id: true, code: true, name: true }, orderBy: { code: "asc" }, take: 200 }),
      prismadb.erp_MaterialLots.findMany({ select: { id: true, internalLotNumber: true, qcStatus: true, material: { select: { code: true } } }, orderBy: { createdAt: "desc" }, take: 200 }),
      prismadb.crm_ManufacturingBatches.findMany({ select: { id: true, batch_number: true, qaDisposition: true, product: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 200 }),
      prismadb.users.findMany({ where: { active: true }, select: { id: true, name: true, email: true, department: true }, orderBy: { name: "asc" }, take: 100 }),
    ]);
    return { state: "ok" as const, products, materials, lots, batches, staff };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const };
    return { state: "error" as const, error: describeDatabaseError(err, "Unable to load quality lookups") };
  }
}

export async function listQualitySpecs() {
  try {
    await requirePermission("qc", "view");
  } catch (e) {
    return { state: "error" as const, data: [], error: authError(e) };
  }
  try {
    const rows = await prismadb.erp_QualitySpecs.findMany({
      include: {
        product: { select: { name: true, sku: true } },
        material: { select: { code: true, name: true } },
        parameters: { orderBy: { sortOrder: "asc" } },
      },
      orderBy: [{ code: "asc" }, { versionNumber: "desc" }],
    });
    return { state: "ok" as const, data: rows };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load specifications") };
  }
}

export async function createQualitySpec(raw: z.input<typeof createSpecSchema>) {
  let actor;
  try {
    actor = await requirePermission("qc", "create");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = createSpecSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid specification" };
  }
  const d = parsed.data;
  try {
    const spec = await prismadb.$transaction(async (tx) => {
      const latest = await tx.erp_QualitySpecs.findFirst({
        where: { code: d.code.toUpperCase() },
        orderBy: { versionNumber: "desc" },
        select: { versionNumber: true },
      });
      const versionNumber = (latest?.versionNumber ?? 0) + 1;
      return tx.erp_QualitySpecs.create({
        data: {
          code: d.code.toUpperCase(),
          title: d.title,
          specType: d.specType,
          productId: d.productId || null,
          materialId: d.materialId || null,
          versionNumber,
          status: "DRAFT",
          effectiveDate: d.effectiveDate ? new Date(d.effectiveDate) : null,
          notes: d.notes || null,
          createdBy: actor.id,
          parameters: {
            create: d.parameters.map((p, idx) => ({
              parameterName: p.parameterName,
              methodRef: p.methodRef || null,
              limitText: p.limitText || null,
              unit: p.unit || null,
              sortOrder: idx,
            })),
          },
        },
      });
    });
    await writeAuditLog({
      entityType: "quality_spec",
      entityId: spec.id,
      action: "created",
      changes: [{ field: "code", old: null, new: `${spec.code} v${spec.versionNumber}` }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/quality", "page");
    return { ok: true as const, id: spec.id, versionNumber: spec.versionNumber };
  } catch (err) {
    return { ok: false as const, error: describeDatabaseError(err, "Failed to create specification") };
  }
}

export async function approveQualitySpec(specId: string) {
  let actor;
  try {
    actor = await requirePermission("qa", "approve");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  try {
    const existing = await prismadb.erp_QualitySpecs.findUnique({ where: { id: specId } });
    if (!existing) return { ok: false as const, error: "Specification not found." };
    if (!canEditQualitySpec(existing.status)) {
      return { ok: false as const, error: `Specification is already ${existing.status} and read-only.` };
    }
    await prismadb.erp_QualitySpecs.update({
      where: { id: specId },
      data: { status: "APPROVED", approvedBy: actor.id, approvedAt: new Date() },
    });
    await writeAuditLog({
      entityType: "quality_spec",
      entityId: specId,
      action: "updated",
      changes: [{ field: "status", old: existing.status, new: "APPROVED" }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/quality", "page");
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: describeDatabaseError(err, "Failed to approve specification") };
  }
}

export async function listQcInspections() {
  try {
    await requirePermission("qc", "view");
  } catch (e) {
    return { state: "error" as const, data: [], error: authError(e) };
  }
  try {
    const rows = await prismadb.erp_QcInspections.findMany({
      include: {
        spec: { select: { code: true, title: true, versionNumber: true } },
        lot: { select: { internalLotNumber: true } },
        batch: { select: { batch_number: true } },
        results: true,
      },
      orderBy: { createdAt: "desc" },
      take: 150,
    });
    return { state: "ok" as const, data: rows };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load inspections") };
  }
}

export async function createQcInspection(raw: z.input<typeof createInspectionSchema>) {
  let actor;
  try {
    actor = await requirePermission("qc", "create");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = createInspectionSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid inspection" };
  }
  const d = parsed.data;
  try {
    const insp = await prismadb.$transaction(async (tx) => {
      const inspectionNumber = await nextSeriesNumber("INSPECTION", { tx });
      let seedResults = d.results;
      if (d.specId && seedResults.length === 0) {
        const specParams = await tx.erp_QualitySpecParameters.findMany({
          where: { specId: d.specId },
          orderBy: { sortOrder: "asc" },
        });
        seedResults = specParams.map((p) => ({
          parameterName: p.parameterName,
          limitText: p.limitText,
          actualValue: null,
          status: "PENDING" as const,
          remarks: null,
        }));
      }
      return tx.erp_QcInspections.create({
        data: {
          inspectionNumber,
          inspectionType: d.inspectionType,
          specId: d.specId || null,
          lotId: d.lotId || null,
          batchId: d.batchId || null,
          status: "PENDING",
          resultRemarks: d.resultRemarks || null,
          inspectedBy: actor.id,
          inspectedAt: new Date(),
          results: {
            create: seedResults.map((r) => ({
              parameterName: r.parameterName,
              limitText: r.limitText || null,
              actualValue: r.actualValue || null,
              status: r.status,
              remarks: r.remarks || null,
            })),
          },
        },
      });
    });
    await writeAuditLog({
      entityType: "qc_inspection",
      entityId: insp.id,
      action: "created",
      changes: [{ field: "inspectionNumber", old: null, new: insp.inspectionNumber }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/quality", "page");
    return { ok: true as const, id: insp.id, inspectionNumber: insp.inspectionNumber };
  } catch (err) {
    return { ok: false as const, error: describeDatabaseError(err, "Failed to create inspection") };
  }
}

export async function reviewQcInspection(raw: z.input<typeof reviewInspectionSchema>) {
  let actor;
  try {
    actor = await requirePermission("qc", "approve");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = reviewInspectionSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid inspection review" };
  }
  const d = parsed.data;
  try {
    const existing = await prismadb.erp_QcInspections.findUnique({ where: { id: d.inspectionId } });
    if (!existing) return { ok: false as const, error: "Inspection not found." };
    await prismadb.erp_QcInspections.update({
      where: { id: d.inspectionId },
      data: {
        status: d.status,
        resultRemarks: d.resultRemarks,
        reviewedBy: actor.id,
        reviewedAt: new Date(),
      },
    });
    await writeAuditLog({
      entityType: "qc_inspection",
      entityId: d.inspectionId,
      action: "updated",
      changes: [{ field: "status", old: existing.status, new: d.status }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/quality", "page");
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: describeDatabaseError(err, "Failed to review inspection") };
  }
}

export async function listDeviations() {
  try {
    await requirePermission("qc", "view");
  } catch (e) {
    return { state: "error" as const, data: [], error: authError(e) };
  }
  try {
    const rows = await prismadb.erp_Deviations.findMany({
      include: {
        batch: { select: { batch_number: true } },
        lot: { select: { internalLotNumber: true } },
        capas: { orderBy: { createdAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
      take: 150,
    });
    return { state: "ok" as const, data: rows };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load deviations") };
  }
}

export async function createDeviation(raw: z.input<typeof createDeviationSchema>) {
  let actor;
  try {
    actor = await requirePermission("qc", "view");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = createDeviationSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid deviation" };
  }
  const d = parsed.data;
  try {
    const dev = await prismadb.$transaction(async (tx) => {
      const deviationNumber = await nextSeriesNumber("DEVIATION", { tx });
      return tx.erp_Deviations.create({
        data: {
          deviationNumber,
          batchId: d.batchId || null,
          lotId: d.lotId || null,
          severity: d.severity,
          title: d.title,
          description: d.description,
          rootCause: d.rootCause || null,
          ownerId: d.ownerId || null,
          dueDate: d.dueDate ? new Date(d.dueDate) : null,
          status: "OPEN",
          createdBy: actor.id,
        },
      });
    });
    await writeAuditLog({
      entityType: "deviation",
      entityId: dev.id,
      action: "created",
      changes: [{ field: "deviationNumber", old: null, new: dev.deviationNumber }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/quality", "page");
    return { ok: true as const, id: dev.id, deviationNumber: dev.deviationNumber };
  } catch (err) {
    return { ok: false as const, error: describeDatabaseError(err, "Failed to log deviation") };
  }
}

export async function closeDeviation(raw: z.input<typeof closeDeviationSchema>) {
  let actor;
  try {
    actor = await requirePermission("qa", "approve");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = closeDeviationSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid closure" };
  }
  const d = parsed.data;
  try {
    const existing = await prismadb.erp_Deviations.findUnique({ where: { id: d.deviationId } });
    if (!existing) return { ok: false as const, error: "Deviation not found." };
    await prismadb.erp_Deviations.update({
      where: { id: d.deviationId },
      data: {
        status: "CLOSED",
        rootCause: d.rootCause || existing.rootCause,
        closureRemarks: d.closureRemarks,
        closedBy: actor.id,
        closedAt: new Date(),
      },
    });
    await writeAuditLog({
      entityType: "deviation",
      entityId: d.deviationId,
      action: "updated",
      changes: [{ field: "status", old: existing.status, new: "CLOSED" }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/quality", "page");
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: describeDatabaseError(err, "Failed to close deviation") };
  }
}

export async function createCapa(raw: z.input<typeof createCapaSchema>) {
  let actor;
  try {
    actor = await requirePermission("qc", "view");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = createCapaSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid CAPA" };
  }
  const d = parsed.data;
  try {
    const capa = await prismadb.$transaction(async (tx) => {
      const capaNumber = await nextSeriesNumber("CAPA", { tx });
      return tx.erp_Capas.create({
        data: {
          capaNumber,
          deviationId: d.deviationId || null,
          actionType: d.actionType,
          actionPlan: d.actionPlan,
          ownerId: d.ownerId || null,
          dueDate: d.dueDate ? new Date(d.dueDate) : null,
          status: "OPEN",
          createdBy: actor.id,
        },
      });
    });
    await writeAuditLog({
      entityType: "capa",
      entityId: capa.id,
      action: "created",
      changes: [{ field: "capaNumber", old: null, new: capa.capaNumber }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/quality", "page");
    return { ok: true as const, id: capa.id, capaNumber: capa.capaNumber };
  } catch (err) {
    return { ok: false as const, error: describeDatabaseError(err, "Failed to create CAPA") };
  }
}

export async function updateCapaStatus(raw: z.input<typeof updateCapaSchema>) {
  let actor;
  try {
    // Closing CAPA requires QA approval (closure review)
    actor =
      raw.status === "CLOSED"
        ? await requirePermission("qa", "approve")
        : await requirePermission("qc", "edit");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = updateCapaSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid CAPA update" };
  }
  const d = parsed.data;
  if (d.status === "CLOSED" && !d.closureRemarks?.trim()) {
    return { ok: false as const, error: "Closure remarks are required to close a CAPA." };
  }
  try {
    const existing = await prismadb.erp_Capas.findUnique({ where: { id: d.capaId } });
    if (!existing) return { ok: false as const, error: "CAPA not found." };
    await prismadb.erp_Capas.update({
      where: { id: d.capaId },
      data: {
        status: d.status,
        closureRemarks: d.closureRemarks || existing.closureRemarks,
        closedBy: d.status === "CLOSED" ? actor.id : existing.closedBy,
        closedAt: d.status === "CLOSED" ? new Date() : existing.closedAt,
      },
    });
    await writeAuditLog({
      entityType: "capa",
      entityId: d.capaId,
      action: "updated",
      changes: [{ field: "status", old: existing.status, new: d.status }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/quality", "page");
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: describeDatabaseError(err, "Failed to update CAPA") };
  }
}

export async function listBatchesForQaDisposition() {
  try {
    await requirePermission("qa", "view");
  } catch (e) {
    return { state: "error" as const, data: [], error: authError(e) };
  }
  try {
    const rows = await prismadb.crm_ManufacturingBatches.findMany({
      include: {
        product: { select: { name: true, sku: true } },
        order: { select: { order_number: true } },
        qaHistory: { orderBy: { decidedAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
      take: 150,
    });
    return { state: "ok" as const, data: serializeDecimalsList(rows) };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load batches for QA") };
  }
}

/**
 * Records QA batch disposition (HOLD / RELEASED / REJECTED) with full immutable history.
 * STRICTLY requires active, named QA department user + mandatory remarks. No admin bypass.
 */
export async function decideBatchQaDisposition(raw: z.input<typeof batchDispositionSchema>) {
  let actor;
  try {
    actor = await requirePermission("qa", "approve");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = batchDispositionSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid QA disposition" };
  }
  const d = parsed.data;

  const check = validateQaDispositionRequest({
    decision: d.decision,
    remarks: d.remarks,
    actorId: actor.id,
    actorDepartment: actor.department,
    actorActive: actor.active,
  });
  if (!check.ok) return { ok: false as const, error: check.error };

  try {
    const userRow = await prismadb.users.findUnique({
      where: { id: actor.id },
      select: { name: true, email: true },
    });
    const actorName = userRow?.name || userRow?.email || actor.id;
    const now = new Date();

    const fromDisp = await prismadb.$transaction(async (tx) => {
      const batch = await tx.crm_ManufacturingBatches.findUnique({
        where: { id: d.batchId },
        select: { id: true, qaDisposition: true },
      });
      if (!batch) throw new Error("NOT_FOUND");

      await tx.crm_ManufacturingBatches.update({
        where: { id: batch.id },
        data: {
          qaDisposition: d.decision,
          qaDispositionBy: actor.id,
          qaDispositionAt: now,
          qaDispositionRemarks: d.remarks,
          qc_status: d.decision,
        },
      });

      await tx.erp_BatchQaHistory.create({
        data: {
          batchId: batch.id,
          fromDisposition: batch.qaDisposition,
          toDisposition: d.decision,
          decidedBy: actor.id,
          decidedByName: actorName,
          decidedAt: now,
          remarks: d.remarks,
        },
      });
      return batch.qaDisposition;
    });

    await writeAuditLog({
      entityType: "batch_qa_disposition",
      entityId: d.batchId,
      action: "updated",
      changes: [
        { field: "qaDisposition", old: fromDisp, new: d.decision },
        { field: "remarks", old: null, new: d.remarks },
      ],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/quality", "page");
    revalidatePath("/[locale]/(routes)/erp/batches", "page");
    return { ok: true as const };
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return { ok: false as const, error: "Batch not found." };
    }
    console.error("[DECIDE_BATCH_QA]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to record QA disposition") };
  }
}
