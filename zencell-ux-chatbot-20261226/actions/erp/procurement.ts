"use server";

import { revalidatePath } from "next/cache";
import Decimal from "decimal.js";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { requirePermission, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { nextSeriesNumber } from "@/lib/number-series";
import { computeLedgerDeltas } from "@/lib/erp/stock-math";
import {
  computePurchaseOrderTotals,
  derivePoStatusFromLines,
  validatePartialReceipt,
} from "@/lib/erp/planning-math";
import { serializeDecimalsList } from "@/lib/serialize-decimals";
import { describeDatabaseError, isMissingSchemaError } from "@/lib/prisma-errors";

const prLineSchema = z.object({
  materialId: z.string().uuid(),
  quantity: z.coerce.number().positive("Quantity must be positive"),
  uomId: z.string().uuid(),
  notes: z.string().trim().max(400).optional().nullable(),
});

const createPrSchema = z.object({
  planId: z.string().uuid().optional().nullable().or(z.literal("")),
  neededByDate: z.string().optional().nullable(),
  notes: z.string().trim().max(1500).optional().nullable(),
  lines: z.array(prLineSchema).min(1, "Add at least one material line"),
});

const reviewPrSchema = z.object({
  prId: z.string().uuid(),
  decision: z.enum(["APPROVE", "REJECT"]),
  reason: z.string().trim().max(500).optional().nullable(),
});

const poLineSchema = z.object({
  materialId: z.string().uuid(),
  orderedQty: z.coerce.number().positive("Ordered quantity must be positive"),
  uomId: z.string().uuid(),
  unitRate: z.coerce.number().min(0, "Rate cannot be negative"),
  taxPct: z.coerce.number().min(0).max(100).default(0),
  notes: z.string().trim().max(400).optional().nullable(),
});

const createPoSchema = z.object({
  supplierId: z.string().uuid(),
  sourcePrId: z.string().uuid().optional().nullable().or(z.literal("")),
  supplierRef: z.string().trim().max(120).optional().nullable(),
  currency: z.string().trim().length(3).default("INR"),
  expectedDeliveryDate: z.string().optional().nullable(),
  notes: z.string().trim().max(1500).optional().nullable(),
  lines: z.array(poLineSchema).min(1, "Add at least one PO line"),
});

const updatePoStatusSchema = z.object({
  poId: z.string().uuid(),
  status: z.enum(["APPROVED", "ISSUED", "CANCELLED"]),
  deliveryStatus: z.string().trim().max(60).optional().nullable(),
});

const grnLineSchema = z.object({
  poLineId: z.string().uuid(),
  receivedQty: z.coerce.number().positive("Received quantity must be positive"),
  internalLotNumber: z.string().trim().min(1, "Internal lot number is required").max(100),
  supplierLotNumber: z.string().trim().max(100).optional().nullable(),
  mfgDate: z.string().optional().nullable(),
  expiryDate: z.string().optional().nullable(),
  coaRef: z.string().trim().max(200).optional().nullable(),
  storageLocation: z.string().trim().max(120).optional().nullable(),
});

const createGrnSchema = z.object({
  poId: z.string().uuid(),
  challanNumber: z.string().trim().max(120).optional().nullable(),
  receivedDate: z.string().optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  lines: z.array(grnLineSchema).min(1, "Enter at least one received line"),
});

const incomingQcReviewSchema = z.object({
  lotId: z.string().uuid(),
  decision: z.enum(["APPROVED", "REJECTED", "HOLD"]),
  coaRef: z.string().trim().max(200).optional().nullable(),
  remarks: z.string().trim().min(1, "QC remarks are required").max(1000),
});

function authError(e: unknown) {
  if (e instanceof AuthenticationError) return "Unauthorized";
  if (e instanceof AuthorizationError) return "Forbidden";
  throw e;
}

export async function getProcurementLookups() {
  try {
    await requirePermission("procurement", "view");
  } catch (e) {
    return { state: "error" as const, error: authError(e) };
  }
  try {
    const [suppliers, materials, uoms, plans] = await Promise.all([
      prismadb.erp_Suppliers.findMany({
        where: { isActive: true },
        select: { id: true, code: true, name: true },
        orderBy: { name: "asc" },
      }),
      prismadb.erp_Materials.findMany({
        where: { isActive: true },
        select: { id: true, code: true, name: true, kind: true, uomId: true, uom: { select: { code: true } } },
        orderBy: { name: "asc" },
      }),
      prismadb.erp_UnitsOfMeasure.findMany({
        where: { isActive: true },
        select: { id: true, code: true, name: true, dimension: true },
        orderBy: { code: "asc" },
      }),
      prismadb.erp_ProductionPlans.findMany({
        where: { status: { not: "CANCELLED" } },
        select: { id: true, planNumber: true },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
    ]);
    return { state: "ok" as const, suppliers, materials, uoms, plans };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const };
    console.error("[GET_PROCUREMENT_LOOKUPS]", err);
    return { state: "error" as const, error: describeDatabaseError(err, "Unable to load procurement lookups") };
  }
}

export async function listPurchaseRequisitions() {
  try {
    await requirePermission("procurement", "view");
  } catch (e) {
    return { state: "error" as const, data: [], error: authError(e) };
  }
  try {
    const rows = await prismadb.erp_PurchaseRequisitions.findMany({
      include: {
        plan: { select: { id: true, planNumber: true } },
        purchaseOrder: { select: { id: true, poNumber: true, status: true } },
        lines: {
          include: {
            material: { select: { id: true, code: true, name: true, kind: true } },
            uom: { select: { id: true, code: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return { state: "ok" as const, data: serializeDecimalsList(rows) };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    console.error("[LIST_PRS]", err);
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load purchase requisitions") };
  }
}

export async function createPurchaseRequisition(raw: z.input<typeof createPrSchema>) {
  let actor;
  try {
    actor = await requirePermission("procurement", "create");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = createPrSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid requisition" };
  }
  const d = parsed.data;

  try {
    const pr = await prismadb.$transaction(async (tx) => {
      const prNumber = await nextSeriesNumber("REQUISITION", { tx });
      return tx.erp_PurchaseRequisitions.create({
        data: {
          prNumber,
          planId: d.planId || null,
          status: "SUBMITTED",
          requestedBy: actor.id,
          neededByDate: d.neededByDate ? new Date(d.neededByDate) : null,
          notes: d.notes || null,
          lines: {
            create: d.lines.map((l) => ({
              materialId: l.materialId,
              quantity: new Decimal(l.quantity).toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
              uomId: l.uomId,
              notes: l.notes || null,
            })),
          },
        },
      });
    });

    await writeAuditLog({
      entityType: "purchase_requisition",
      entityId: pr.id,
      action: "created",
      changes: [{ field: "prNumber", old: null, new: pr.prNumber }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/procurement", "page");
    return { ok: true as const, id: pr.id, prNumber: pr.prNumber };
  } catch (err) {
    console.error("[CREATE_PR]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to create requisition") };
  }
}

export async function reviewPurchaseRequisition(raw: z.input<typeof reviewPrSchema>) {
  let actor;
  try {
    actor = await requirePermission("procurement", "approve");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = reviewPrSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid review" };
  }
  const d = parsed.data;
  if (d.decision === "REJECT" && !d.reason?.trim()) {
    return { ok: false as const, error: "Rejection reason is required." };
  }

  try {
    const existing = await prismadb.erp_PurchaseRequisitions.findUnique({ where: { id: d.prId } });
    if (!existing) return { ok: false as const, error: "Requisition not found." };
    if (existing.status !== "DRAFT" && existing.status !== "SUBMITTED") {
      return { ok: false as const, error: `Cannot review requisition in status ${existing.status}.` };
    }

    const nextStatus = d.decision === "APPROVE" ? "APPROVED" : "REJECTED";
    await prismadb.erp_PurchaseRequisitions.update({
      where: { id: d.prId },
      data: {
        status: nextStatus,
        approvedBy: d.decision === "APPROVE" ? actor.id : null,
        approvedAt: d.decision === "APPROVE" ? new Date() : null,
        rejectionReason: d.decision === "REJECT" ? d.reason || null : null,
      },
    });
    await writeAuditLog({
      entityType: "purchase_requisition",
      entityId: d.prId,
      action: "updated",
      changes: [{ field: "status", old: existing.status, new: nextStatus }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/procurement", "page");
    return { ok: true as const };
  } catch (err) {
    console.error("[REVIEW_PR]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to review requisition") };
  }
}

export async function listPurchaseOrders() {
  try {
    await requirePermission("procurement", "view");
  } catch (e) {
    return { state: "error" as const, data: [], error: authError(e) };
  }
  try {
    const rows = await prismadb.erp_PurchaseOrders.findMany({
      include: {
        supplier: { select: { id: true, code: true, name: true } },
        sourcePr: { select: { id: true, prNumber: true } },
        lines: {
          include: {
            material: { select: { id: true, code: true, name: true, kind: true } },
            uom: { select: { id: true, code: true } },
          },
        },
        goodsReceipts: { select: { id: true, grnNumber: true, status: true, receivedDate: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return { state: "ok" as const, data: serializeDecimalsList(rows) };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    console.error("[LIST_POS]", err);
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load purchase orders") };
  }
}

export async function createPurchaseOrder(raw: z.input<typeof createPoSchema>) {
  let actor;
  try {
    actor = await requirePermission("procurement", "create");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = createPoSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid purchase order" };
  }
  const d = parsed.data;

  let totals;
  try {
    totals = computePurchaseOrderTotals(d.lines);
  } catch (err) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Invalid PO pricing" };
  }

  try {
    const po = await prismadb.$transaction(async (tx) => {
      if (d.sourcePrId) {
        const pr = await tx.erp_PurchaseRequisitions.findUnique({
          where: { id: d.sourcePrId },
          select: { id: true, status: true },
        });
        if (!pr) throw new Error("PR_NOT_FOUND");
        if (pr.status !== "APPROVED") throw new Error("PR_NOT_APPROVED");
      }

      const poNumber = await nextSeriesNumber("PURCHASE_ORDER", { tx });
      const created = await tx.erp_PurchaseOrders.create({
        data: {
          poNumber,
          supplierId: d.supplierId,
          sourcePrId: d.sourcePrId || null,
          supplierRef: d.supplierRef || null,
          currency: d.currency.toUpperCase(),
          status: "DRAFT",
          deliveryStatus: "PENDING",
          expectedDeliveryDate: d.expectedDeliveryDate ? new Date(d.expectedDeliveryDate) : null,
          subtotal: totals.subtotal,
          taxTotal: totals.taxTotal,
          grandTotal: totals.grandTotal,
          notes: d.notes || null,
          createdBy: actor.id,
          updatedBy: actor.id,
          lines: {
            create: d.lines.map((line, i) => ({
              materialId: line.materialId,
              orderedQty: totals.lines[i].orderedQty,
              receivedQty: new Decimal(0),
              uomId: line.uomId,
              unitRate: totals.lines[i].unitRate,
              taxPct: totals.lines[i].taxPct,
              lineSubtotal: totals.lines[i].lineSubtotal,
              lineTax: totals.lines[i].lineTax,
              lineTotal: totals.lines[i].lineTotal,
              notes: line.notes || null,
            })),
          },
        },
      });

      if (d.sourcePrId) {
        await tx.erp_PurchaseRequisitions.update({
          where: { id: d.sourcePrId },
          data: { status: "CONVERTED" },
        });
      }
      return created;
    });

    await writeAuditLog({
      entityType: "purchase_order",
      entityId: po.id,
      action: "created",
      changes: [
        { field: "poNumber", old: null, new: po.poNumber },
        { field: "grandTotal", old: null, new: po.grandTotal.toString() },
      ],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/procurement", "page");
    return { ok: true as const, id: po.id, poNumber: po.poNumber };
  } catch (err) {
    if (err instanceof Error && err.message === "PR_NOT_FOUND") {
      return { ok: false as const, error: "Source requisition not found." };
    }
    if (err instanceof Error && err.message === "PR_NOT_APPROVED") {
      return { ok: false as const, error: "Only APPROVED requisitions can be converted to a Purchase Order." };
    }
    console.error("[CREATE_PO]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to create purchase order") };
  }
}

export async function updatePurchaseOrderStatus(raw: z.input<typeof updatePoStatusSchema>) {
  let actor;
  try {
    actor = await requirePermission("procurement", "approve");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = updatePoStatusSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid status update" };
  }
  const d = parsed.data;

  try {
    const existing = await prismadb.erp_PurchaseOrders.findUnique({ where: { id: d.poId } });
    if (!existing) return { ok: false as const, error: "Purchase order not found." };
    if (existing.status === "RECEIVED" || existing.status === "CANCELLED") {
      return { ok: false as const, error: `Cannot change PO in status ${existing.status}.` };
    }

    await prismadb.erp_PurchaseOrders.update({
      where: { id: d.poId },
      data: {
        status: d.status,
        deliveryStatus: d.deliveryStatus ?? existing.deliveryStatus,
        approvedBy: d.status === "APPROVED" ? actor.id : existing.approvedBy,
        approvedAt: d.status === "APPROVED" ? new Date() : existing.approvedAt,
        updatedBy: actor.id,
      },
    });
    await writeAuditLog({
      entityType: "purchase_order",
      entityId: d.poId,
      action: "updated",
      changes: [{ field: "status", old: existing.status, new: d.status }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/procurement", "page");
    return { ok: true as const };
  } catch (err) {
    console.error("[UPDATE_PO_STATUS]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to update purchase order") };
  }
}

export async function listGoodsReceipts() {
  try {
    await requirePermission("inventory", "view");
  } catch (e) {
    return { state: "error" as const, data: [], error: authError(e) };
  }
  try {
    const rows = await prismadb.erp_GoodsReceipts.findMany({
      include: {
        po: { select: { id: true, poNumber: true, status: true } },
        supplier: { select: { id: true, code: true, name: true } },
        lines: {
          include: {
            material: { select: { code: true, name: true, kind: true } },
            uom: { select: { code: true } },
            lot: { select: { id: true, internalLotNumber: true, qcStatus: true, expiryDate: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return { state: "ok" as const, data: serializeDecimalsList(rows) };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    console.error("[LIST_GRNS]", err);
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load goods receipts") };
  }
}

/**
 * Records a Goods Receipt (GRN) against an approved/issued/partially-received PO.
 * Partial receipts are allowed; over-receipts are strictly blocked under a row lock.
 * Every created material lot ALWAYS starts as `QC_PENDING` (never auto-approved).
 */
export async function createGoodsReceipt(raw: z.input<typeof createGrnSchema>) {
  let actor;
  try {
    actor = await requirePermission("inventory", "create");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = createGrnSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid goods receipt" };
  }
  const d = parsed.data;

  try {
    const grn = await prismadb.$transaction(async (tx) => {
      const po = await tx.erp_PurchaseOrders.findUnique({
        where: { id: d.poId },
        include: { lines: true },
      });
      if (!po) throw new Error("PO_NOT_FOUND");
      if (!["APPROVED", "ISSUED", "PARTIALLY_RECEIVED"].includes(po.status)) {
        throw new Error("PO_NOT_RECEIVABLE");
      }

      const grnNumber = await nextSeriesNumber("GRN", { tx });
      const createdGrn = await tx.erp_GoodsReceipts.create({
        data: {
          grnNumber,
          poId: po.id,
          supplierId: po.supplierId,
          challanNumber: d.challanNumber || null,
          receivedDate: d.receivedDate ? new Date(d.receivedDate) : new Date(),
          status: "PENDING_QC",
          notes: d.notes || null,
          receivedBy: actor.id,
        },
      });

      for (const lineInput of d.lines) {
        // Lock the PO line row to prevent concurrent over-receipts
        await tx.$queryRaw`
          SELECT "id" FROM "erp_PurchaseOrderLines" WHERE "id" = ${lineInput.poLineId}::uuid FOR UPDATE
        `;
        const poLine = await tx.erp_PurchaseOrderLines.findUnique({
          where: { id: lineInput.poLineId },
        });
        if (!poLine || poLine.poId !== po.id) throw new Error("PO_LINE_NOT_FOUND");

        const check = validatePartialReceipt({
          orderedQty: poLine.orderedQty.toString(),
          alreadyReceivedQty: poLine.receivedQty.toString(),
          receiptQty: lineInput.receivedQty,
        });
        if (!check.ok) {
          throw new Error(`OVER_RECEIPT:${check.error}`);
        }

        const lot = await tx.erp_MaterialLots.create({
          data: {
            materialId: poLine.materialId,
            supplierId: po.supplierId,
            internalLotNumber: lineInput.internalLotNumber,
            supplierLotNumber: lineInput.supplierLotNumber || null,
            mfgDate: lineInput.mfgDate ? new Date(lineInput.mfgDate) : null,
            expiryDate: lineInput.expiryDate ? new Date(lineInput.expiryDate) : null,
            coaRef: lineInput.coaRef || null,
            storageLocation: lineInput.storageLocation || null,
            // Incoming goods ALWAYS start as QC_PENDING
            qcStatus: "QC_PENDING",
            createdBy: actor.id,
          },
        });

        const deltas = computeLedgerDeltas("RECEIPT", lineInput.receivedQty);
        await tx.erp_StockLedger.create({
          data: {
            lotId: lot.id,
            materialId: poLine.materialId,
            txnType: "RECEIPT",
            qtyDelta: deltas.qtyDelta,
            reservedDelta: deltas.reservedDelta,
            uomId: poLine.uomId,
            referenceType: "GRN",
            referenceId: createdGrn.id,
            reason: `GRN ${grnNumber} against PO ${po.poNumber} (QC Pending)`,
            createdBy: actor.id,
          },
        });

        await tx.erp_GoodsReceiptLines.create({
          data: {
            grnId: createdGrn.id,
            poLineId: poLine.id,
            materialId: poLine.materialId,
            lotId: lot.id,
            receivedQty: new Decimal(lineInput.receivedQty).toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
            uomId: poLine.uomId,
            supplierLotNumber: lineInput.supplierLotNumber || null,
            mfgDate: lineInput.mfgDate ? new Date(lineInput.mfgDate) : null,
            expiryDate: lineInput.expiryDate ? new Date(lineInput.expiryDate) : null,
            coaRef: lineInput.coaRef || null,
            storageLocation: lineInput.storageLocation || null,
          },
        });

        await tx.erp_PurchaseOrderLines.update({
          where: { id: poLine.id },
          data: { receivedQty: check.newTotalReceived },
        });
      }

      const refreshedLines = await tx.erp_PurchaseOrderLines.findMany({
        where: { poId: po.id },
        select: { orderedQty: true, receivedQty: true },
      });
      const nextPoStatus = derivePoStatusFromLines(
        refreshedLines.map((l) => ({
          orderedQty: l.orderedQty.toString(),
          receivedQty: l.receivedQty.toString(),
        })),
        po.status
      );

      await tx.erp_PurchaseOrders.update({
        where: { id: po.id },
        data: {
          status: nextPoStatus as any,
          deliveryStatus: nextPoStatus === "RECEIVED" ? "DELIVERED" : "PARTIAL",
          actualDeliveryDate: nextPoStatus === "RECEIVED" ? new Date() : po.actualDeliveryDate,
          updatedBy: actor.id,
        },
      });

      return createdGrn;
    });

    await writeAuditLog({
      entityType: "goods_receipt",
      entityId: grn.id,
      action: "created",
      changes: [{ field: "grnNumber", old: null, new: grn.grnNumber }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/procurement", "page");
    revalidatePath("/[locale]/(routes)/erp/inventory", "page");
    return { ok: true as const, id: grn.id, grnNumber: grn.grnNumber };
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "PO_NOT_FOUND") return { ok: false as const, error: "Purchase order not found." };
      if (err.message === "PO_NOT_RECEIVABLE") {
        return { ok: false as const, error: "PO must be APPROVED, ISSUED, or PARTIALLY_RECEIVED before goods receipt." };
      }
      if (err.message === "PO_LINE_NOT_FOUND") return { ok: false as const, error: "PO line not found." };
      if (err.message.startsWith("OVER_RECEIPT:")) {
        return { ok: false as const, error: err.message.replace("OVER_RECEIPT:", "") };
      }
    }
    console.error("[CREATE_GRN]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to record goods receipt") };
  }
}

export async function listPendingIncomingQcLots() {
  try {
    await requirePermission("qc", "view");
  } catch (e) {
    return { state: "error" as const, data: [], error: authError(e) };
  }
  try {
    const lots = await prismadb.erp_MaterialLots.findMany({
      where: { qcStatus: { in: ["QC_PENDING", "HOLD"] } },
      include: {
        material: { select: { code: true, name: true, kind: true, uom: { select: { code: true } } } },
        supplier: { select: { code: true, name: true } },
        grnLines: {
          take: 1,
          select: {
            receivedQty: true,
            grn: { select: { id: true, grnNumber: true, receivedDate: true } },
          },
        },
        ledgerEntries: { select: { qtyDelta: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    const data = lots.map((l) => {
      const totalOnHand = l.ledgerEntries.reduce(
        (acc, e) => acc.plus(e.qtyDelta.toString()),
        new Decimal(0)
      );
      return {
        id: l.id,
        internalLotNumber: l.internalLotNumber,
        supplierLotNumber: l.supplierLotNumber,
        materialCode: l.material.code,
        materialName: l.material.name,
        materialKind: l.material.kind,
        uomCode: l.material.uom.code,
        supplierName: l.supplier?.name ?? null,
        grnNumber: l.grnLines[0]?.grn.grnNumber ?? null,
        receivedQty: totalOnHand.toNumber(),
        expiryDate: l.expiryDate ? l.expiryDate.toISOString() : null,
        coaRef: l.coaRef,
        qcStatus: l.qcStatus,
        qcRemarks: l.qcRemarks,
      };
    });
    return { state: "ok" as const, data };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    console.error("[LIST_PENDING_QC_LOTS]", err);
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load QC pending lots") };
  }
}

/**
 * Incoming QC decision — STRICTLY requires `qc:approve` (QC department ONLY).
 * Admin/manager roles without explicit QC department assignment are rejected.
 */
export async function reviewIncomingLotQc(raw: z.input<typeof incomingQcReviewSchema>) {
  let actor;
  try {
    actor = await requirePermission("qc", "approve");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = incomingQcReviewSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid QC review" };
  }
  const d = parsed.data;

  try {
    const result = await prismadb.$transaction(async (tx) => {
      const lot = await tx.erp_MaterialLots.findUnique({
        where: { id: d.lotId },
        include: { grnLines: { select: { grnId: true } } },
      });
      if (!lot) throw new Error("NOT_FOUND");

      await tx.erp_MaterialLots.update({
        where: { id: lot.id },
        data: {
          qcStatus: d.decision,
          coaRef: d.coaRef || lot.coaRef,
          qcRemarks: d.remarks,
          qcBy: actor.id,
          qcAt: new Date(),
        },
      });

      // Refresh linked GRN statuses (QC_PARTIAL vs QC_COMPLETED)
      const grnIds = Array.from(new Set(lot.grnLines.map((gl) => gl.grnId)));
      for (const grnId of grnIds) {
        const grnLines = await tx.erp_GoodsReceiptLines.findMany({
          where: { grnId },
          include: { lot: { select: { qcStatus: true } } },
        });
        const anyPending = grnLines.some((gl) => gl.lot.qcStatus === "QC_PENDING");
        const anyReviewed = grnLines.some((gl) => gl.lot.qcStatus !== "QC_PENDING");
        const nextGrnStatus = !anyPending && anyReviewed ? "QC_COMPLETED" : anyReviewed ? "QC_PARTIAL" : "PENDING_QC";
        await tx.erp_GoodsReceipts.update({
          where: { id: grnId },
          data: { status: nextGrnStatus },
        });
      }
      return lot;
    });

    await writeAuditLog({
      entityType: "material_lot",
      entityId: result.id,
      action: "updated",
      changes: [
        { field: "qcStatus", old: result.qcStatus, new: d.decision },
        { field: "qcRemarks", old: result.qcRemarks ?? null, new: d.remarks },
      ],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/procurement", "page");
    revalidatePath("/[locale]/(routes)/erp/inventory", "page");
    return { ok: true as const };
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return { ok: false as const, error: "Material lot not found." };
    }
    console.error("[REVIEW_INCOMING_LOT_QC]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to record QC decision") };
  }
}
