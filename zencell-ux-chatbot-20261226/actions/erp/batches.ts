"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import Decimal from "decimal.js";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { requirePermission, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { nextSeriesNumber } from "@/lib/number-series";
import { getTodayRangeInTimeZone } from "@/lib/business-time";
import { getBusinessTimezone } from "@/lib/business-time-server";
import { computeLedgerDeltas, computeLotBalance } from "@/lib/erp/stock-math";
import {
  computeBatchYieldPct,
  deriveMrStatusFromLines,
  evaluateReconciliation,
  validateLotForIssue,
} from "@/lib/erp/batch-math";
import { serializeDecimalsList } from "@/lib/serialize-decimals";
import { describeDatabaseError, isMissingSchemaError } from "@/lib/prisma-errors";

const mrLineSchema = z.object({
  materialId: z.string().uuid(),
  requestedQty: z.coerce.number().positive("Requested quantity must be positive"),
  uomId: z.string().uuid(),
  notes: z.string().trim().max(400).optional().nullable(),
});

const createMrSchema = z.object({
  productionOrderId: z.string().uuid().optional().nullable().or(z.literal("")),
  batchId: z.string().uuid().optional().nullable().or(z.literal("")),
  notes: z.string().trim().max(1000).optional().nullable(),
  lines: z.array(mrLineSchema).min(1, "Add at least one material line"),
});

const reviewMrSchema = z.object({
  mrId: z.string().uuid(),
  decision: z.enum(["APPROVE", "REJECT"]),
  notes: z.string().trim().max(500).optional().nullable(),
});

const issueLotSchema = z.object({
  mrId: z.string().uuid(),
  mrLineId: z.string().uuid(),
  lotId: z.string().uuid(),
  issueQty: z.coerce.number().positive("Issue quantity must be greater than zero"),
  notes: z.string().trim().max(500).optional().nullable(),
});

const reconcileLineSchema = z.object({
  issueLineId: z.string().uuid(),
  consumedQty: z.coerce.number().min(0),
  returnedQty: z.coerce.number().min(0),
  wastageQty: z.coerce.number().min(0),
  adjustedQty: z.coerce.number().default(0),
  varianceReason: z.string().trim().max(1000).optional().nullable(),
  approveVariance: z.boolean().default(false),
});

const createBatchSchema = z.object({
  batchNumber: z.string().trim().min(1, "Batch number is required").max(80),
  productionOrderId: z.string().uuid().optional().nullable().or(z.literal("")),
  orderId: z.string().uuid().optional().nullable().or(z.literal("")),
  productId: z.string().uuid().optional().nullable().or(z.literal("")),
  formulationId: z.string().uuid().optional().nullable().or(z.literal("")),
  plannedQty: z.coerce.number().positive().optional().nullable(),
  operatorId: z.string().uuid().optional().nullable().or(z.literal("")),
  reviewerId: z.string().uuid().optional().nullable().or(z.literal("")),
  mfgDate: z.string().optional().nullable(),
  expDate: z.string().optional().nullable(),
  remarks: z.string().trim().max(1500).optional().nullable(),
});

const updateBatchSchema = z.object({
  batchId: z.string().uuid(),
  status: z.enum(["PLANNED", "IN_PROGRESS", "COMPLETED", "ON_HOLD", "CANCELLED"]).optional(),
  producedQty: z.coerce.number().min(0).optional().nullable(),
  operatorId: z.string().uuid().optional().nullable().or(z.literal("")),
  reviewerId: z.string().uuid().optional().nullable().or(z.literal("")),
  startedAt: z.string().optional().nullable(),
  completedAt: z.string().optional().nullable(),
  deviationsNote: z.string().trim().max(2000).optional().nullable(),
  remarks: z.string().trim().max(2000).optional().nullable(),
});

const createStageConfigSchema = z.object({
  productId: z.string().uuid().optional().nullable().or(z.literal("")),
  dosageForm: z.string().trim().max(80).optional().nullable(),
  stage: z.enum([
    "ORDER_CONFIRMED",
    "RM_PROCUREMENT",
    "RM_READY",
    "PM_PROCUREMENT",
    "PM_READY",
    "MANUFACTURING",
    "QC",
    "QA_RELEASE",
    "PACKING",
    "FINISHED_GOODS",
    "DISPATCH",
    "DELIVERED",
  ]),
  materialKind: z.enum(["RM", "PM"]).default("RM"),
  label: z.string().trim().min(1).max(120),
  checkPrompt: z.string().trim().max(500).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
});

const ipcCheckSchema = z.object({
  stageProgressId: z.string().uuid(),
  parameter: z.string().trim().min(1, "Parameter name is required").max(160),
  targetNote: z.string().trim().max(240).optional().nullable(),
  actualValue: z.string().trim().max(240).optional().nullable(),
  status: z.enum(["PENDING", "PASS", "FAIL"]).default("PENDING"),
  remarks: z.string().trim().max(1000).optional().nullable(),
});

function authError(e: unknown) {
  if (e instanceof AuthenticationError) return "Unauthorized";
  if (e instanceof AuthorizationError) return "Forbidden";
  throw e;
}

export async function getBatchLookups() {
  try {
    await requirePermission("production", "view");
  } catch (e) {
    return { state: "error" as const, error: authError(e) };
  }
  try {
    const [productionOrders, products, formulations, materials, lots, staff, orders] =
      await Promise.all([
        prismadb.erp_ProductionOrders.findMany({
          where: { status: { not: "CANCELLED" } },
          include: { product: { select: { id: true, name: true } }, uom: { select: { code: true } } },
          orderBy: { createdAt: "desc" },
          take: 100,
        }),
        prismadb.crm_Products.findMany({
          where: { deletedAt: null },
          select: { id: true, name: true, sku: true, dosage_form: true },
          orderBy: { name: "asc" },
          take: 200,
        }),
        prismadb.erp_Formulations.findMany({
          where: { status: "APPROVED" },
          select: { id: true, productId: true, versionNumber: true },
          orderBy: { versionNumber: "desc" },
        }),
        prismadb.erp_Materials.findMany({
          where: { isActive: true },
          select: { id: true, code: true, name: true, kind: true, uomId: true, uom: { select: { code: true } } },
          orderBy: { code: "asc" },
        }),
        prismadb.erp_MaterialLots.findMany({
          include: {
            material: { select: { id: true, code: true, uom: { select: { code: true } } } },
            ledgerEntries: { select: { qtyDelta: true, reservedDelta: true } },
          },
          orderBy: [{ expiryDate: "asc" }, { createdAt: "desc" }],
          take: 300,
        }),
        prismadb.users.findMany({
          where: { active: true },
          select: { id: true, name: true, email: true, department: true },
          orderBy: { name: "asc" },
          take: 100,
        }),
        prismadb.crm_Orders.findMany({
          where: { status: { not: "CANCELLED" } },
          select: { id: true, order_number: true },
          orderBy: { createdAt: "desc" },
          take: 100,
        }),
      ]);

    const lotsWithBal = lots.map((l) => {
      const bal = computeLotBalance(l.ledgerEntries);
      return {
        id: l.id,
        materialId: l.materialId,
        materialCode: l.material.code,
        uomCode: l.material.uom.code,
        internalLotNumber: l.internalLotNumber,
        qcStatus: l.qcStatus,
        expiryDate: l.expiryDate ? l.expiryDate.toISOString() : null,
        onHand: bal.onHand.toNumber(),
        available: bal.available.toNumber(),
      };
    });

    return {
      state: "ok" as const,
      productionOrders: serializeDecimalsList(productionOrders),
      products,
      formulations,
      materials,
      lots: lotsWithBal,
      staff,
      orders,
    };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const };
    console.error("[GET_BATCH_LOOKUPS]", err);
    return { state: "error" as const, error: describeDatabaseError(err, "Unable to load batch lookups") };
  }
}

export async function listMaterialRequisitions() {
  try {
    await requirePermission("production", "view");
  } catch (e) {
    return { state: "error" as const, data: [], error: authError(e) };
  }
  try {
    const rows = await prismadb.erp_MaterialRequisitions.findMany({
      include: {
        productionOrder: { select: { id: true, productionOrderNumber: true } },
        batch: { select: { id: true, batch_number: true } },
        lines: {
          include: {
            material: { select: { id: true, code: true, name: true, kind: true } },
            uom: { select: { id: true, code: true } },
            issueLines: {
              include: {
                lot: { select: { id: true, internalLotNumber: true, qcStatus: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return { state: "ok" as const, data: serializeDecimalsList(rows) };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    console.error("[LIST_MRS]", err);
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load material requisitions") };
  }
}

export async function createMaterialRequisition(raw: z.input<typeof createMrSchema>) {
  let actor;
  try {
    actor = await requirePermission("production", "create");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = createMrSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid material requisition" };
  }
  const d = parsed.data;

  try {
    const mr = await prismadb.$transaction(async (tx) => {
      const mrNumber = await nextSeriesNumber("REQUISITION", { tx });
      return tx.erp_MaterialRequisitions.create({
        data: {
          mrNumber,
          productionOrderId: d.productionOrderId || null,
          batchId: d.batchId || null,
          status: "SUBMITTED",
          requestedBy: actor.id,
          reviewNotes: d.notes || null,
          lines: {
            create: d.lines.map((l) => ({
              materialId: l.materialId,
              requestedQty: new Decimal(l.requestedQty).toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
              issuedQty: new Decimal(0),
              uomId: l.uomId,
              notes: l.notes || null,
            })),
          },
        },
      });
    });

    await writeAuditLog({
      entityType: "material_requisition",
      entityId: mr.id,
      action: "created",
      changes: [{ field: "mrNumber", old: null, new: mr.mrNumber }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/batches", "page");
    return { ok: true as const, id: mr.id, mrNumber: mr.mrNumber };
  } catch (err) {
    console.error("[CREATE_MR]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to create material requisition") };
  }
}

export async function reviewMaterialRequisition(raw: z.input<typeof reviewMrSchema>) {
  let actor;
  try {
    actor = await requirePermission("production", "approve");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = reviewMrSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid review" };
  }
  const d = parsed.data;
  if (d.decision === "REJECT" && !d.notes?.trim()) {
    return { ok: false as const, error: "Reason is required when rejecting a requisition." };
  }

  try {
    const existing = await prismadb.erp_MaterialRequisitions.findUnique({ where: { id: d.mrId } });
    if (!existing) return { ok: false as const, error: "Requisition not found." };
    if (existing.status !== "DRAFT" && existing.status !== "SUBMITTED") {
      return { ok: false as const, error: `Cannot review requisition in status ${existing.status}.` };
    }
    const nextStatus = d.decision === "APPROVE" ? "APPROVED" : "REJECTED";
    await prismadb.erp_MaterialRequisitions.update({
      where: { id: d.mrId },
      data: {
        status: nextStatus,
        reviewedBy: actor.id,
        reviewedAt: new Date(),
        reviewNotes: d.notes || existing.reviewNotes,
      },
    });
    await writeAuditLog({
      entityType: "material_requisition",
      entityId: d.mrId,
      action: "updated",
      changes: [{ field: "status", old: existing.status, new: nextStatus }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/batches", "page");
    return { ok: true as const };
  } catch (err) {
    console.error("[REVIEW_MR]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to review requisition") };
  }
}

/**
 * Issues a material lot against an approved requisition line.
 * Server-side strictly blocks expired, rejected, HOLD, QC_PENDING, and insufficient lots
 * under a PostgreSQL row lock (`FOR UPDATE`). Partial issue is allowed.
 */
export async function issueMaterialLot(raw: z.input<typeof issueLotSchema>) {
  let actor;
  try {
    actor = await requirePermission("inventory", "edit");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = issueLotSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid material issue" };
  }
  const d = parsed.data;

  try {
    const tz = await getBusinessTimezone();
    const { dateKey } = getTodayRangeInTimeZone(tz, new Date());
    const todayUtc = new Date(`${dateKey}T00:00:00.000Z`);

    const issue = await prismadb.$transaction(async (tx) => {
      const mr = await tx.erp_MaterialRequisitions.findUnique({ where: { id: d.mrId } });
      if (!mr) throw new Error("MR_NOT_FOUND");
      if (!["APPROVED", "PARTIALLY_ISSUED"].includes(mr.status)) {
        throw new Error("MR_NOT_APPROVED");
      }

      const mrLine = await tx.erp_MaterialRequisitionLines.findUnique({ where: { id: d.mrLineId } });
      if (!mrLine || mrLine.mrId !== mr.id) throw new Error("MR_LINE_NOT_FOUND");

      // Row-lock the lot to prevent concurrent over-issue
      await tx.$queryRaw`
        SELECT "id" FROM "erp_MaterialLots" WHERE "id" = ${d.lotId}::uuid FOR UPDATE
      `;
      const lot = await tx.erp_MaterialLots.findUnique({
        where: { id: d.lotId },
        include: { ledgerEntries: { select: { qtyDelta: true, reservedDelta: true } } },
      });
      if (!lot) throw new Error("LOT_NOT_FOUND");
      if (lot.materialId !== mrLine.materialId) throw new Error("LOT_MATERIAL_MISMATCH");

      const balance = computeLotBalance(lot.ledgerEntries);
      const eligibility = validateLotForIssue(
        {
          internalLotNumber: lot.internalLotNumber,
          qcStatus: lot.qcStatus,
          expiryDate: lot.expiryDate,
          onHand: balance.onHand,
          issueQty: d.issueQty,
        },
        todayUtc
      );
      if (!eligibility.ok) {
        throw new Error(`BLOCKED:${eligibility.error}`);
      }

      const issueHeader = await tx.erp_MaterialIssues.create({
        data: {
          mrId: mr.id,
          batchId: mr.batchId,
          issuedBy: actor.id,
          notes: d.notes || null,
        },
      });

      const deltas = computeLedgerDeltas("ISSUE", d.issueQty);
      await tx.erp_StockLedger.create({
        data: {
          lotId: lot.id,
          materialId: lot.materialId,
          txnType: "ISSUE",
          qtyDelta: deltas.qtyDelta,
          reservedDelta: deltas.reservedDelta,
          uomId: mrLine.uomId,
          referenceType: "MATERIAL_ISSUE",
          referenceId: issueHeader.id,
          reason: d.notes || `Issued against ${mr.mrNumber}`,
          createdBy: actor.id,
        },
      });

      await tx.erp_MaterialIssueLines.create({
        data: {
          issueId: issueHeader.id,
          mrLineId: mrLine.id,
          materialId: lot.materialId,
          lotId: lot.id,
          uomId: mrLine.uomId,
          issuedQty: new Decimal(d.issueQty).toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
        },
      });

      await tx.erp_MaterialRequisitionLines.update({
        where: { id: mrLine.id },
        data: {
          issuedQty: new Decimal(mrLine.issuedQty.toString())
            .plus(d.issueQty)
            .toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
        },
      });

      const allLines = await tx.erp_MaterialRequisitionLines.findMany({
        where: { mrId: mr.id },
        select: { requestedQty: true, issuedQty: true },
      });
      const nextMrStatus = deriveMrStatusFromLines(
        allLines.map((l) => ({
          requestedQty: l.requestedQty.toString(),
          issuedQty: l.issuedQty.toString(),
        })),
        mr.status
      );
      await tx.erp_MaterialRequisitions.update({
        where: { id: mr.id },
        data: { status: nextMrStatus as any },
      });

      return issueHeader;
    });

    await writeAuditLog({
      entityType: "material_issue",
      entityId: issue.id,
      action: "created",
      changes: [
        { field: "lotId", old: null, new: d.lotId },
        { field: "issueQty", old: null, new: String(d.issueQty) },
      ],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/batches", "page");
    revalidatePath("/[locale]/(routes)/erp/inventory", "page");
    return { ok: true as const, id: issue.id };
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "MR_NOT_FOUND") return { ok: false as const, error: "Material requisition not found." };
      if (err.message === "MR_NOT_APPROVED") return { ok: false as const, error: "Requisition must be APPROVED or PARTIALLY_ISSUED before issuing lots." };
      if (err.message === "MR_LINE_NOT_FOUND") return { ok: false as const, error: "Requisition line not found." };
      if (err.message === "LOT_NOT_FOUND") return { ok: false as const, error: "Material lot not found." };
      if (err.message === "LOT_MATERIAL_MISMATCH") return { ok: false as const, error: "Selected lot does not match the requested material." };
      if (err.message.startsWith("BLOCKED:")) return { ok: false as const, error: err.message.replace("BLOCKED:", "") };
    }
    console.error("[ISSUE_MATERIAL_LOT]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to issue material lot") };
  }
}

/**
 * Records consumption, returns unused material to stock, logs wastage/adjustments,
 * and enforces: issued = consumed + returned + wastage + adjusted, OR explained
 * reason + authorized reviewer approval for any variance.
 */
export async function reconcileMaterialIssueLine(raw: z.input<typeof reconcileLineSchema>) {
  let actor;
  try {
    actor = raw.approveVariance
      ? await requirePermission("production", "approve")
      : await requirePermission("production", "edit");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = reconcileLineSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid reconciliation input" };
  }
  const d = parsed.data;

  try {
    const result = await prismadb.$transaction(async (tx) => {
      const line = await tx.erp_MaterialIssueLines.findUnique({
        where: { id: d.issueLineId },
        include: { issue: { select: { id: true, mrId: true } } },
      });
      if (!line) throw new Error("NOT_FOUND");
      if (line.reconciled) throw new Error("ALREADY_RECONCILED");

      const approverId = d.approveVariance ? actor.id : null;
      const evalRes = evaluateReconciliation({
        issuedQty: line.issuedQty.toString(),
        consumedQty: d.consumedQty,
        returnedQty: d.returnedQty,
        wastageQty: d.wastageQty,
        adjustedQty: d.adjustedQty,
        varianceReason: d.varianceReason,
        varianceApprovedBy: approverId,
      });

      if (!evalRes.canReconcile) {
        throw new Error(`VARIANCE:${evalRes.error}`);
      }

      // Return unused material back to the lot ledger (only net delta over previously recorded returns)
      const prevReturned = new Decimal(line.returnedQty.toString());
      const returnDiff = new Decimal(d.returnedQty).minus(prevReturned);
      if (returnDiff.gt(0)) {
        const deltas = computeLedgerDeltas("RETURN", returnDiff.toString());
        await tx.erp_StockLedger.create({
          data: {
            lotId: line.lotId,
            materialId: line.materialId,
            txnType: "RETURN",
            qtyDelta: deltas.qtyDelta,
            reservedDelta: deltas.reservedDelta,
            uomId: line.uomId,
            referenceType: "MATERIAL_RETURN",
            referenceId: line.id,
            reason: d.varianceReason || "Unused material returned during batch reconciliation",
            createdBy: actor.id,
          },
        });
      }

      await tx.erp_MaterialIssueLines.update({
        where: { id: line.id },
        data: {
          consumedQty: new Decimal(d.consumedQty).toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
          returnedQty: new Decimal(d.returnedQty).toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
          wastageQty: new Decimal(d.wastageQty).toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
          adjustedQty: new Decimal(d.adjustedQty).toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
          varianceQty: evalRes.varianceQty,
          varianceReason: d.varianceReason || null,
          varianceApprovedBy: evalRes.balanced ? null : approverId,
          varianceApprovedAt: evalRes.balanced ? null : new Date(),
          reconciled: true,
        },
      });

      return { mrId: line.issue.mrId, varianceQty: evalRes.varianceQty.toNumber(), balanced: evalRes.balanced };
    });

    await writeAuditLog({
      entityType: "material_issue",
      entityId: d.issueLineId,
      action: "updated",
      changes: [
        { field: "reconciled", old: false, new: true },
        { field: "varianceQty", old: null, new: result.varianceQty },
      ],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/batches", "page");
    revalidatePath("/[locale]/(routes)/erp/inventory", "page");
    return { ok: true as const, ...result };
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "NOT_FOUND") return { ok: false as const, error: "Issue line not found." };
      if (err.message === "ALREADY_RECONCILED") return { ok: false as const, error: "Issue line is already reconciled." };
      if (err.message.startsWith("VARIANCE:")) return { ok: false as const, error: err.message.replace("VARIANCE:", "") };
    }
    console.error("[RECONCILE_ISSUE_LINE]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to reconcile issue line") };
  }
}

export async function listBatches() {
  try {
    await requirePermission("production", "view");
  } catch (e) {
    return { state: "error" as const, data: [], error: authError(e) };
  }
  try {
    const rows = await prismadb.crm_ManufacturingBatches.findMany({
      include: {
        order: { select: { id: true, order_number: true } },
        product: { select: { id: true, name: true, sku: true, dosage_form: true } },
        productionOrder: { select: { id: true, productionOrderNumber: true } },
        formulation: { select: { id: true, versionNumber: true } },
        stage_progress: {
          orderBy: { createdAt: "asc" },
          include: { inProcessChecks: { orderBy: { createdAt: "asc" } } },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 150,
    });
    return { state: "ok" as const, data: serializeDecimalsList(rows) };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    console.error("[LIST_BATCHES]", err);
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load batches") };
  }
}

export async function createBatch(raw: z.input<typeof createBatchSchema>) {
  let actor;
  try {
    actor = await requirePermission("production", "create");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = createBatchSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid batch input" };
  }
  const d = parsed.data;

  try {
    const batch = await prismadb.$transaction(async (tx) => {
      let formulaVersion: number | null = null;
      if (d.formulationId) {
        const f = await tx.erp_Formulations.findUnique({
          where: { id: d.formulationId },
          select: { versionNumber: true, status: true },
        });
        if (!f || f.status !== "APPROVED") {
          throw new Error("FORMULA_NOT_APPROVED");
        }
        formulaVersion = f.versionNumber;
      }

      const product = d.productId
        ? await tx.crm_Products.findUnique({
            where: { id: d.productId },
            select: { dosage_form: true },
          })
        : null;

      const created = await tx.crm_ManufacturingBatches.create({
        data: {
          batch_number: d.batchNumber,
          orderId: d.orderId || null,
          productionOrderId: d.productionOrderId || null,
          productId: d.productId || null,
          formulationId: d.formulationId || null,
          formulaVersion,
          planned_qty: d.plannedQty != null ? new Decimal(d.plannedQty).toDecimalPlaces(3, Decimal.ROUND_HALF_UP) : null,
          operatorId: d.operatorId || null,
          reviewerId: d.reviewerId || null,
          mfg_date: d.mfgDate ? new Date(d.mfgDate) : null,
          exp_date: d.expDate ? new Date(d.expDate) : null,
          remarks: d.remarks || null,
          status: "PLANNED",
          qc_status: "PENDING",
          createdBy: actor.id,
        },
      });

      // Seed stage progress from configurable product/dosageForm stages (reusing crm_BatchStageProgress)
      const configs = await tx.erp_StageConfigs.findMany({
        where: {
          isActive: true,
          OR: [
            ...(d.productId ? [{ productId: d.productId }] : []),
            ...(product?.dosage_form ? [{ dosageForm: product.dosage_form, productId: null }] : []),
          ],
        },
        orderBy: { sortOrder: "asc" },
      });

      const stagesToCreate =
        configs.length > 0
          ? configs.map((c) => ({
              batchId: created.id,
              stage: c.stage,
              material_kind: c.materialKind,
              status: "NOT_STARTED" as const,
              notes: c.checkPrompt || c.label,
              updated_by: actor.id,
            }))
          : [
              { batchId: created.id, stage: "MANUFACTURING" as const, material_kind: "RM" as const, status: "NOT_STARTED" as const, updated_by: actor.id },
              { batchId: created.id, stage: "QC" as const, material_kind: "RM" as const, status: "NOT_STARTED" as const, updated_by: actor.id },
              { batchId: created.id, stage: "QA_RELEASE" as const, material_kind: "RM" as const, status: "NOT_STARTED" as const, updated_by: actor.id },
              { batchId: created.id, stage: "PACKING" as const, material_kind: "PM" as const, status: "NOT_STARTED" as const, updated_by: actor.id },
            ];

      await tx.crm_BatchStageProgress.createMany({
        data: stagesToCreate,
        skipDuplicates: true,
      });

      return created;
    });

    await writeAuditLog({
      entityType: "batch",
      entityId: batch.id,
      action: "created",
      changes: [{ field: "batch_number", old: null, new: batch.batch_number }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/batches", "page");
    return { ok: true as const, id: batch.id, batchNumber: batch.batch_number };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { ok: false as const, error: `Batch number "${d.batchNumber}" already exists (must be globally unique).` };
    }
    if (err instanceof Error && err.message === "FORMULA_NOT_APPROVED") {
      return { ok: false as const, error: "Only APPROVED formulations can be linked to a manufacturing batch." };
    }
    console.error("[CREATE_BATCH]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to create manufacturing batch") };
  }
}

export async function updateBatchProgress(raw: z.input<typeof updateBatchSchema>) {
  let actor;
  try {
    actor = await requirePermission("production", "edit");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = updateBatchSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid batch update" };
  }
  const d = parsed.data;

  try {
    const existing = await prismadb.crm_ManufacturingBatches.findUnique({ where: { id: d.batchId } });
    if (!existing) return { ok: false as const, error: "Batch not found." };

    const nextProduced =
      d.producedQty === undefined
        ? existing.produced_qty
        : d.producedQty === null
          ? null
          : new Decimal(d.producedQty).toDecimalPlaces(3, Decimal.ROUND_HALF_UP);
    const yieldPct = computeBatchYieldPct(
      existing.planned_qty ? existing.planned_qty.toString() : null,
      nextProduced ? nextProduced.toString() : null
    );

    await prismadb.crm_ManufacturingBatches.update({
      where: { id: d.batchId },
      data: {
        status: d.status ?? existing.status,
        produced_qty: nextProduced,
        actualYieldPct: yieldPct,
        operatorId: d.operatorId === undefined ? existing.operatorId : d.operatorId || null,
        reviewerId: d.reviewerId === undefined ? existing.reviewerId : d.reviewerId || null,
        startedAt: d.startedAt === undefined ? existing.startedAt : d.startedAt ? new Date(d.startedAt) : null,
        completedAt: d.completedAt === undefined ? existing.completedAt : d.completedAt ? new Date(d.completedAt) : null,
        deviationsNote: d.deviationsNote === undefined ? existing.deviationsNote : d.deviationsNote,
        remarks: d.remarks === undefined ? existing.remarks : d.remarks,
      },
    });
    await writeAuditLog({
      entityType: "batch",
      entityId: d.batchId,
      action: "updated",
      changes: [{ field: "status", old: existing.status, new: d.status ?? existing.status }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/batches", "page");
    return { ok: true as const, yieldPct: yieldPct ? yieldPct.toNumber() : null };
  } catch (err) {
    console.error("[UPDATE_BATCH_PROGRESS]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to update batch") };
  }
}

export async function listStageConfigs() {
  try {
    await requirePermission("production", "view");
  } catch (e) {
    return { state: "error" as const, data: [], error: authError(e) };
  }
  try {
    const rows = await prismadb.erp_StageConfigs.findMany({
      include: { product: { select: { name: true, sku: true } } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    return { state: "ok" as const, data: rows };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load stage configs") };
  }
}

export async function createStageConfig(raw: z.input<typeof createStageConfigSchema>) {
  let actor;
  try {
    actor = await requirePermission("production", "edit");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = createStageConfigSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid stage configuration" };
  }
  const d = parsed.data;
  try {
    const row = await prismadb.erp_StageConfigs.create({
      data: {
        productId: d.productId || null,
        dosageForm: d.dosageForm || null,
        stage: d.stage,
        materialKind: d.materialKind,
        label: d.label,
        checkPrompt: d.checkPrompt || null,
        sortOrder: d.sortOrder,
      },
    });
    await writeAuditLog({
      entityType: "stage_config",
      entityId: row.id,
      action: "created",
      changes: [{ field: "label", old: null, new: row.label }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/batches", "page");
    return { ok: true as const, id: row.id };
  } catch (err) {
    return { ok: false as const, error: describeDatabaseError(err, "Failed to save stage config") };
  }
}

export async function recordInProcessCheck(raw: z.input<typeof ipcCheckSchema>) {
  let actor;
  try {
    actor = await requirePermission("production", "edit");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = ipcCheckSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid in-process check" };
  }
  const d = parsed.data;
  try {
    const row = await prismadb.erp_BatchInProcessChecks.create({
      data: {
        stageProgressId: d.stageProgressId,
        parameter: d.parameter,
        targetNote: d.targetNote || null,
        actualValue: d.actualValue || null,
        status: d.status,
        remarks: d.remarks || null,
        checkedBy: actor.id,
        checkedAt: new Date(),
      },
    });
    await writeAuditLog({
      entityType: "ipc_check",
      entityId: row.id,
      action: "created",
      changes: [{ field: "status", old: null, new: d.status }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/batches", "page");
    return { ok: true as const, id: row.id };
  } catch (err) {
    return { ok: false as const, error: describeDatabaseError(err, "Failed to record in-process check") };
  }
}
