"use server";

import { revalidatePath } from "next/cache";
import Decimal from "decimal.js";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { requirePermission, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { nextSeriesNumber } from "@/lib/number-series";
import { isBatchReleasedForFgOrDispatch, validateQaDispositionRequest } from "@/lib/erp/quality-gates";
import {
  computeFgBalance,
  validateFgDispatch,
  type BackwardTraceReport,
  type ForwardTraceReport,
} from "@/lib/erp/fg-traceability";
import { serializeDecimalsList } from "@/lib/serialize-decimals";
import { describeDatabaseError, isMissingSchemaError } from "@/lib/prisma-errors";

const createPackingSchema = z.object({
  bulkBatchId: z.string().uuid(),
  packSize: z.string().trim().max(80).optional().nullable(),
  artworkVersion: z.string().trim().max(80).optional().nullable(),
  mfgDate: z.string().optional().nullable(),
  expDate: z.string().optional().nullable(),
  plannedPacks: z.coerce.number().positive("Planned packs must be greater than zero"),
});

const reconcilePackingSchema = z.object({
  packingBatchId: z.string().uuid(),
  actualPacks: z.coerce.number().min(0),
  consumedPacks: z.coerce.number().min(0),
  rejectedPacks: z.coerce.number().min(0),
  returnedPacks: z.coerce.number().min(0),
  remarks: z.string().trim().max(1000).optional().nullable(),
});

const packingQaSchema = z.object({
  packingBatchId: z.string().uuid(),
  decision: z.enum(["HOLD", "RELEASED", "REJECTED"]),
  remarks: z.string().trim().min(1, "QA remarks are required").max(1000),
});

const addPmLotSchema = z.object({
  packingBatchId: z.string().uuid(),
  materialId: z.string().uuid(),
  lotId: z.string().uuid(),
  uomId: z.string().uuid(),
  issuedQty: z.coerce.number().positive(),
  consumedQty: z.coerce.number().min(0).default(0),
  rejectedQty: z.coerce.number().min(0).default(0),
  returnedQty: z.coerce.number().min(0).default(0),
});

const receiveFgSchema = z.object({
  batchId: z.string().uuid(),
  packingBatchId: z.string().uuid().optional().nullable().or(z.literal("")),
  quantity: z.coerce.number().positive("Quantity must be greater than zero"),
  unit: z.string().trim().max(40).optional().nullable(),
  reason: z.string().trim().max(500).optional().nullable(),
});

const allocateFgSchema = z.object({
  batchId: z.string().uuid(),
  orderId: z.string().uuid(),
  quantity: z.coerce.number().positive("Allocation quantity must be positive"),
  unit: z.string().trim().max(40).optional().nullable(),
  reason: z.string().trim().max(400).optional().nullable(),
});

const partialDispatchSchema = z.object({
  orderId: z.string().uuid(),
  batchId: z.string().uuid(),
  quantity: z.coerce.number().positive("Dispatch quantity must be greater than zero"),
  unit: z.string().trim().max(40).optional().nullable(),
  invoiceRef: z.string().trim().max(120).optional().nullable(),
  transporter: z.string().trim().max(120).optional().nullable(),
  trackingNumber: z.string().trim().max(120).optional().nullable(),
  destination: z.string().trim().max(300).optional().nullable(),
  remarks: z.string().trim().max(1000).optional().nullable(),
});

function authError(e: unknown) {
  if (e instanceof AuthenticationError) return "Unauthorized";
  if (e instanceof AuthorizationError) return "Forbidden";
  throw e;
}

export async function getPackingAndDispatchLookups() {
  try {
    await requirePermission("packing", "view");
  } catch (e) {
    return { state: "error" as const, error: authError(e) };
  }
  try {
    const [batches, pmMaterials, pmLots, orders] = await Promise.all([
      prismadb.crm_ManufacturingBatches.findMany({
        include: { product: { select: { id: true, name: true, sku: true, pack_size: true } } },
        orderBy: { createdAt: "desc" },
        take: 150,
      }),
      prismadb.erp_Materials.findMany({
        where: { isActive: true, kind: "PM" },
        select: { id: true, code: true, name: true, uomId: true, uom: { select: { code: true } } },
        orderBy: { code: "asc" },
      }),
      prismadb.erp_MaterialLots.findMany({
        include: { material: { select: { id: true, code: true, name: true, kind: true, uomId: true } } },
        orderBy: { createdAt: "desc" },
        take: 250,
      }),
      prismadb.crm_Orders.findMany({
        where: { status: { not: "CANCELLED" } },
        include: {
          account: { select: { name: true } },
          items: { select: { quantity: true, unit: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 150,
      }),
    ]);

    return {
      state: "ok" as const,
      batches: serializeDecimalsList(batches),
      pmMaterials,
      pmLots,
      orders: serializeDecimalsList(orders),
    };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const };
    return { state: "error" as const, error: describeDatabaseError(err, "Unable to load packing/dispatch lookups") };
  }
}

export async function listPackingBatches() {
  try {
    await requirePermission("packing", "view");
  } catch (e) {
    return { state: "error" as const, data: [], error: authError(e) };
  }
  try {
    const rows = await prismadb.erp_PackingBatches.findMany({
      include: {
        bulkBatch: { select: { id: true, batch_number: true, qaDisposition: true } },
        product: { select: { name: true, sku: true } },
        pmLots: {
          include: {
            material: { select: { code: true, name: true } },
            lot: { select: { internalLotNumber: true, supplierLotNumber: true } },
            uom: { select: { code: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 150,
    });
    return { state: "ok" as const, data: serializeDecimalsList(rows) };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load packing batches") };
  }
}

export async function createPackingBatch(raw: z.input<typeof createPackingSchema>) {
  let actor;
  try {
    actor = await requirePermission("packing", "create");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = createPackingSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid packing batch" };
  }
  const d = parsed.data;
  try {
    const pb = await prismadb.$transaction(async (tx) => {
      const bulk = await tx.crm_ManufacturingBatches.findUnique({
        where: { id: d.bulkBatchId },
        select: { id: true, productId: true, mfg_date: true, exp_date: true },
      });
      if (!bulk) throw new Error("BULK_NOT_FOUND");
      const num = await nextSeriesNumber("PACKING_BATCH", { tx });
      return tx.erp_PackingBatches.create({
        data: {
          packingBatchNumber: num,
          bulkBatchId: bulk.id,
          productId: bulk.productId,
          packSize: d.packSize || null,
          artworkVersion: d.artworkVersion || null,
          mfgDate: d.mfgDate ? new Date(d.mfgDate) : bulk.mfg_date,
          expDate: d.expDate ? new Date(d.expDate) : bulk.exp_date,
          plannedPacks: new Decimal(d.plannedPacks).toDecimalPlaces(3, Decimal.ROUND_HALF_UP),
          status: "PLANNED",
          qaStatus: "PENDING",
          createdBy: actor.id,
        },
      });
    });
    await writeAuditLog({
      entityType: "packing_batch",
      entityId: pb.id,
      action: "created",
      changes: [{ field: "packingBatchNumber", old: null, new: pb.packingBatchNumber }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/dispatch", "page");
    return { ok: true as const, id: pb.id, packingBatchNumber: pb.packingBatchNumber };
  } catch (err) {
    if (err instanceof Error && err.message === "BULK_NOT_FOUND") {
      return { ok: false as const, error: "Bulk manufacturing batch not found." };
    }
    return { ok: false as const, error: describeDatabaseError(err, "Failed to create packing batch") };
  }
}

export async function addPackingPmLot(raw: z.input<typeof addPmLotSchema>) {
  let actor;
  try {
    actor = await requirePermission("packing", "edit");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = addPmLotSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid PM lot entry" };
  }
  const d = parsed.data;
  try {
    const lot = await prismadb.erp_MaterialLots.findUnique({
      where: { id: d.lotId },
      select: { id: true, qcStatus: true, internalLotNumber: true },
    });
    if (!lot) return { ok: false as const, error: "PM lot not found." };
    if (lot.qcStatus !== "APPROVED") {
      return { ok: false as const, error: `PM lot ${lot.internalLotNumber} is ${lot.qcStatus} and cannot be used in packing.` };
    }
    await prismadb.erp_PackingPmLots.create({
      data: {
        packingBatchId: d.packingBatchId,
        materialId: d.materialId,
        lotId: d.lotId,
        uomId: d.uomId,
        issuedQty: new Decimal(d.issuedQty).toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
        consumedQty: new Decimal(d.consumedQty).toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
        rejectedQty: new Decimal(d.rejectedQty).toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
        returnedQty: new Decimal(d.returnedQty).toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
      },
    });
    await writeAuditLog({
      entityType: "packing_batch",
      entityId: d.packingBatchId,
      action: "relation_added",
      changes: [{ field: "pmLotId", old: null, new: d.lotId }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/dispatch", "page");
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: describeDatabaseError(err, "Failed to link PM lot") };
  }
}

export async function reconcilePackingBatch(raw: z.input<typeof reconcilePackingSchema>) {
  let actor;
  try {
    actor = await requirePermission("packing", "edit");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = reconcilePackingSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid packing reconciliation" };
  }
  const d = parsed.data;
  try {
    await prismadb.erp_PackingBatches.update({
      where: { id: d.packingBatchId },
      data: {
        actualPacks: new Decimal(d.actualPacks).toDecimalPlaces(3, Decimal.ROUND_HALF_UP),
        consumedPacks: new Decimal(d.consumedPacks).toDecimalPlaces(3, Decimal.ROUND_HALF_UP),
        rejectedPacks: new Decimal(d.rejectedPacks).toDecimalPlaces(3, Decimal.ROUND_HALF_UP),
        returnedPacks: new Decimal(d.returnedPacks).toDecimalPlaces(3, Decimal.ROUND_HALF_UP),
        reconciled: true,
        reconciliationRemarks: d.remarks || null,
        status: "COMPLETED",
      },
    });
    await writeAuditLog({
      entityType: "packing_batch",
      entityId: d.packingBatchId,
      action: "updated",
      changes: [{ field: "reconciled", old: false, new: true }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/dispatch", "page");
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: describeDatabaseError(err, "Failed to reconcile packing batch") };
  }
}

export async function decidePackingQaStatus(raw: z.input<typeof packingQaSchema>) {
  let actor;
  try {
    actor = await requirePermission("qa", "approve");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = packingQaSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid QA decision" };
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
    await prismadb.erp_PackingBatches.update({
      where: { id: d.packingBatchId },
      data: { qaStatus: d.decision, qaBy: actor.id, qaAt: new Date(), qaRemarks: d.remarks },
    });
    await writeAuditLog({
      entityType: "packing_batch",
      entityId: d.packingBatchId,
      action: "updated",
      changes: [{ field: "qaStatus", old: null, new: d.decision }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/dispatch", "page");
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: describeDatabaseError(err, "Failed to update packing QA status") };
  }
}

export async function listFinishedGoodsStock() {
  try {
    await requirePermission("dispatch", "view");
  } catch (e) {
    return { state: "error" as const, data: [], error: authError(e) };
  }
  try {
    const batches = await prismadb.crm_ManufacturingBatches.findMany({
      include: {
        product: { select: { name: true, sku: true } },
        fgLedgerEntries: { select: { qtyDelta: true, allocatedDelta: true, unit: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 150,
    });
    const data = batches.map((b) => {
      const bal = computeFgBalance(b.fgLedgerEntries);
      return {
        batchId: b.id,
        batchNumber: b.batch_number,
        productName: b.product?.name ?? null,
        qaDisposition: b.qaDisposition,
        unit: b.fgLedgerEntries[0]?.unit ?? null,
        onHand: bal.onHand.toNumber(),
        allocated: bal.allocated.toNumber(),
        available: bal.available.toNumber(),
      };
    });
    return { state: "ok" as const, data };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load finished goods stock") };
  }
}

/**
 * Only QA RELEASED batches may enter Finished Goods stock.
 */
export async function receiveBatchToFinishedGoods(raw: z.input<typeof receiveFgSchema>) {
  let actor;
  try {
    actor = await requirePermission("dispatch", "create");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = receiveFgSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid FG receipt" };
  }
  const d = parsed.data;
  try {
    const entry = await prismadb.$transaction(async (tx) => {
      const batch = await tx.crm_ManufacturingBatches.findUnique({
        where: { id: d.batchId },
        select: { id: true, batch_number: true, qaDisposition: true },
      });
      if (!batch) throw new Error("NOT_FOUND");
      if (!isBatchReleasedForFgOrDispatch(batch)) {
        throw new Error(`BLOCKED:Batch ${batch.batch_number} is ${batch.qaDisposition}. Only QA RELEASED batches can enter Finished Goods stock.`);
      }
      return tx.erp_FinishedGoodsLedger.create({
        data: {
          batchId: batch.id,
          packingBatchId: d.packingBatchId || null,
          txnType: "RECEIPT",
          qtyDelta: new Decimal(d.quantity).toDecimalPlaces(3, Decimal.ROUND_HALF_UP),
          allocatedDelta: new Decimal(0),
          unit: d.unit || "PACKS",
          referenceType: "BATCH_FG_RECEIPT",
          referenceId: batch.id,
          reason: d.reason || "QA Released batch received into Finished Goods",
          createdBy: actor.id,
        },
      });
    });
    await writeAuditLog({
      entityType: "fg_ledger",
      entityId: entry.id,
      action: "created",
      changes: [{ field: "qtyDelta", old: null, new: String(d.quantity) }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/dispatch", "page");
    return { ok: true as const, id: entry.id };
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "NOT_FOUND") return { ok: false as const, error: "Batch not found." };
      if (err.message.startsWith("BLOCKED:")) return { ok: false as const, error: err.message.replace("BLOCKED:", "") };
    }
    return { ok: false as const, error: describeDatabaseError(err, "Failed to receive batch into FG") };
  }
}

export async function allocateFgToOrder(raw: z.input<typeof allocateFgSchema>) {
  let actor;
  try {
    actor = await requirePermission("dispatch", "edit");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = allocateFgSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid FG allocation" };
  }
  const d = parsed.data;
  try {
    const entry = await prismadb.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id" FROM "crm_ManufacturingBatches" WHERE "id" = ${d.batchId}::uuid FOR UPDATE
      `;
      const batch = await tx.crm_ManufacturingBatches.findUnique({
        where: { id: d.batchId },
        include: { fgLedgerEntries: { select: { qtyDelta: true, allocatedDelta: true } } },
      });
      if (!batch) throw new Error("NOT_FOUND");
      if (!isBatchReleasedForFgOrDispatch(batch)) {
        throw new Error(`BLOCKED:Batch ${batch.batch_number} is ${batch.qaDisposition} and cannot be allocated.`);
      }
      const bal = computeFgBalance(batch.fgLedgerEntries);
      if (new Decimal(d.quantity).gt(bal.available)) {
        throw new Error(`BLOCKED:Available FG stock is ${bal.available.toFixed(3)}, cannot allocate ${d.quantity}.`);
      }
      return tx.erp_FinishedGoodsLedger.create({
        data: {
          batchId: d.batchId,
          orderId: d.orderId,
          txnType: "ALLOCATE",
          qtyDelta: new Decimal(0),
          allocatedDelta: new Decimal(d.quantity).toDecimalPlaces(3, Decimal.ROUND_HALF_UP),
          unit: d.unit || "PACKS",
          referenceType: "SALES_ORDER",
          referenceId: d.orderId,
          reason: d.reason || "Allocated to sales order",
          createdBy: actor.id,
        },
      });
    });
    revalidatePath("/[locale]/(routes)/erp/dispatch", "page");
    return { ok: true as const, id: entry.id };
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "NOT_FOUND") return { ok: false as const, error: "Batch not found." };
      if (err.message.startsWith("BLOCKED:")) return { ok: false as const, error: err.message.replace("BLOCKED:", "") };
    }
    return { ok: false as const, error: describeDatabaseError(err, "Failed to allocate FG stock") };
  }
}

export async function listDispatches() {
  try {
    await requirePermission("dispatch", "view");
  } catch (e) {
    return { state: "error" as const, data: [], error: authError(e) };
  }
  try {
    const rows = await prismadb.crm_Dispatches.findMany({
      include: {
        order: { select: { id: true, order_number: true, status: true, account: { select: { name: true } } } },
        items: { include: { batch: { select: { id: true, batch_number: true, qaDisposition: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 150,
    });
    return { state: "ok" as const, data: serializeDecimalsList(rows) };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load dispatches") };
  }
}

/**
 * Partial dispatch allowed, over-dispatch strictly blocked under a PostgreSQL row lock.
 * Unreleased, HOLD, and REJECTED batches are strictly blocked.
 */
export async function createPartialDispatch(raw: z.input<typeof partialDispatchSchema>) {
  let actor;
  try {
    actor = await requirePermission("dispatch", "create");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  const parsed = partialDispatchSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid dispatch input" };
  }
  const d = parsed.data;
  try {
    const dispatch = await prismadb.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id" FROM "crm_ManufacturingBatches" WHERE "id" = ${d.batchId}::uuid FOR UPDATE
      `;
      const batch = await tx.crm_ManufacturingBatches.findUnique({
        where: { id: d.batchId },
        include: {
          product: { select: { name: true } },
          fgLedgerEntries: { select: { qtyDelta: true, allocatedDelta: true } },
        },
      });
      if (!batch) throw new Error("BATCH_NOT_FOUND");
      if (!isBatchReleasedForFgOrDispatch(batch)) {
        throw new Error(`BLOCKED:Batch ${batch.batch_number} is ${batch.qaDisposition}. Only QA RELEASED batches can be dispatched.`);
      }

      const order = await tx.crm_Orders.findUnique({
        where: { id: d.orderId },
        include: {
          items: { select: { quantity: true } },
          dispatches: { include: { items: { select: { quantity: true } } } },
        },
      });
      if (!order || order.status === "CANCELLED") throw new Error("ORDER_INVALID");

      const orderedTotal = order.items.reduce((acc, i) => acc.plus(i.quantity.toString()), new Decimal(0));
      const dispatchedTotal = order.dispatches.reduce(
        (acc, dsp) =>
          acc.plus(
            dsp.items.reduce((s, it) => s.plus(it.quantity ? it.quantity.toString() : "0"), new Decimal(0))
          ),
        new Decimal(0)
      );
      const fgBal = computeFgBalance(batch.fgLedgerEntries);

      const check = validateFgDispatch({
        fgOnHand: fgBal.onHand,
        dispatchQty: d.quantity,
        orderedQtyForSo: orderedTotal.gt(0) ? orderedTotal : null,
        alreadyDispatchedForSo: dispatchedTotal,
      });
      if (!check.ok) throw new Error(`BLOCKED:${check.error}`);

      const dispatchNumber = await nextSeriesNumber("DISPATCH", { tx });
      const now = new Date();
      const created = await tx.crm_Dispatches.create({
        data: {
          orderId: order.id,
          dispatch_number: dispatchNumber,
          dispatch_date: now,
          invoice_ref: d.invoiceRef || null,
          transporter: d.transporter || null,
          tracking_number: d.trackingNumber || null,
          destination: d.destination || null,
          status: "DISPATCHED",
          remarks: d.remarks || null,
          createdBy: actor.id,
          items: {
            create: {
              batchId: batch.id,
              product_name: batch.product?.name ?? null,
              quantity: new Decimal(d.quantity).toDecimalPlaces(3, Decimal.ROUND_HALF_UP),
              unit: d.unit || "PACKS",
            },
          },
        },
      });

      await tx.erp_FinishedGoodsLedger.create({
        data: {
          batchId: batch.id,
          orderId: order.id,
          dispatchId: created.id,
          txnType: "DISPATCH",
          qtyDelta: new Decimal(d.quantity).neg().toDecimalPlaces(3, Decimal.ROUND_HALF_UP),
          allocatedDelta: new Decimal(0),
          unit: d.unit || "PACKS",
          referenceType: "DISPATCH",
          referenceId: created.id,
          reason: `Dispatched ${dispatchNumber}${d.invoiceRef ? ` (Inv: ${d.invoiceRef})` : ""}`,
          createdBy: actor.id,
        },
      });

      await tx.crm_Orders.update({
        where: { id: order.id },
        data: {
          status: check.nextOrderStatus === "PARTIALLY_DISPATCHED" ? "PARTIALLY_DISPATCHED" : "DELIVERED",
          current_stage: check.nextOrderStatus === "PARTIALLY_DISPATCHED" ? "DISPATCH" : "DELIVERED",
          actual_dispatch_date: now,
          updatedBy: actor.id,
        },
      });

      return created;
    });

    await writeAuditLog({
      entityType: "dispatch",
      entityId: dispatch.id,
      action: "created",
      changes: [{ field: "dispatch_number", old: null, new: dispatch.dispatch_number }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/dispatch", "page");
    revalidatePath(`/locale/(routes)/crm/orders/${d.orderId}`, "page");
    return { ok: true as const, id: dispatch.id, dispatchNumber: dispatch.dispatch_number };
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "BATCH_NOT_FOUND") return { ok: false as const, error: "Batch not found." };
      if (err.message === "ORDER_INVALID") return { ok: false as const, error: "Order not found or cancelled." };
      if (err.message.startsWith("BLOCKED:")) return { ok: false as const, error: err.message.replace("BLOCKED:", "") };
    }
    return { ok: false as const, error: describeDatabaseError(err, "Failed to create dispatch") };
  }
}

export async function markDispatchDelivered(dispatchId: string) {
  let actor;
  try {
    actor = await requirePermission("dispatch", "edit");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }
  try {
    const now = new Date();
    await prismadb.crm_Dispatches.update({
      where: { id: dispatchId },
      data: { status: "DELIVERED", delivered_date: now },
    });
    await writeAuditLog({
      entityType: "dispatch",
      entityId: dispatchId,
      action: "updated",
      changes: [{ field: "status", old: "DISPATCHED", new: "DELIVERED" }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/dispatch", "page");
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: describeDatabaseError(err, "Failed to mark delivered") };
  }
}

export async function getBackwardTrace(batchId: string): Promise<
  | { ok: true; data: BackwardTraceReport }
  | { ok: false; error: string }
> {
  try {
    await requirePermission("dispatch", "view");
  } catch (e) {
    return { ok: false, error: authError(e) };
  }
  try {
    const batch = await prismadb.crm_ManufacturingBatches.findUnique({
      where: { id: batchId },
      include: {
        product: { select: { name: true } },
        materialIssues: {
          include: {
            lines: {
              include: {
                material: { select: { code: true, name: true, kind: true } },
                uom: { select: { code: true } },
                lot: {
                  include: {
                    supplier: { select: { name: true } },
                    grnLines: { take: 1, include: { grn: { select: { grnNumber: true } } } },
                  },
                },
              },
            },
          },
        },
        packingBatches: {
          include: {
            pmLots: {
              include: {
                material: { select: { code: true, name: true, kind: true } },
                uom: { select: { code: true } },
                lot: {
                  include: {
                    supplier: { select: { name: true } },
                    grnLines: { take: 1, include: { grn: { select: { grnNumber: true } } } },
                  },
                },
              },
            },
          },
        },
        dispatch_items: {
          include: {
            dispatch: {
              include: {
                order: { select: { order_number: true, account: { select: { name: true } } } },
              },
            },
          },
        },
      },
    });
    if (!batch) return { ok: false, error: "Batch not found." };

    const materials: BackwardTraceReport["materials"] = [];
    for (const iss of batch.materialIssues) {
      for (const l of iss.lines) {
        materials.push({
          source: "MANUFACTURING_ISSUE",
          materialCode: l.material.code,
          materialName: l.material.name,
          materialKind: l.material.kind,
          internalLotNumber: l.lot.internalLotNumber,
          supplierLotNumber: l.lot.supplierLotNumber,
          supplierName: l.lot.supplier?.name ?? null,
          grnNumber: l.lot.grnLines[0]?.grn.grnNumber ?? null,
          qtyUsed: l.consumedQty.gt(0) ? l.consumedQty.toString() : l.issuedQty.toString(),
          uomCode: l.uom.code,
        });
      }
    }
    for (const pb of batch.packingBatches) {
      for (const pm of pb.pmLots) {
        materials.push({
          source: "PACKING_PM",
          materialCode: pm.material.code,
          materialName: pm.material.name,
          materialKind: pm.material.kind,
          internalLotNumber: pm.lot.internalLotNumber,
          supplierLotNumber: pm.lot.supplierLotNumber,
          supplierName: pm.lot.supplier?.name ?? null,
          grnNumber: pm.lot.grnLines[0]?.grn.grnNumber ?? null,
          qtyUsed: pm.consumedQty.gt(0) ? pm.consumedQty.toString() : pm.issuedQty.toString(),
          uomCode: pm.uom.code,
        });
      }
    }

    return {
      ok: true,
      data: {
        batchNumber: batch.batch_number,
        productName: batch.product?.name ?? null,
        qaDisposition: batch.qaDisposition,
        plannedQty: batch.planned_qty ? batch.planned_qty.toString() : null,
        producedQty: batch.produced_qty ? batch.produced_qty.toString() : null,
        materials,
        packingBatches: batch.packingBatches.map((pb) => ({
          packingBatchNumber: pb.packingBatchNumber,
          actualPacks: pb.actualPacks.toString(),
          packSize: pb.packSize,
          artworkVersion: pb.artworkVersion,
          qaStatus: pb.qaStatus,
        })),
        dispatches: batch.dispatch_items.map((di) => ({
          dispatchNumber: di.dispatch.dispatch_number || di.dispatch.id,
          orderNumber: di.dispatch.order.order_number,
          customerName: di.dispatch.order.account?.name ?? null,
          quantity: di.quantity ? di.quantity.toString() : "0",
          unit: di.unit,
          invoiceRef: di.dispatch.invoice_ref,
          dispatchDate: di.dispatch.dispatch_date ? di.dispatch.dispatch_date.toISOString() : null,
          deliveredDate: di.dispatch.delivered_date ? di.dispatch.delivered_date.toISOString() : null,
          status: di.dispatch.status,
        })),
      },
    };
  } catch (err) {
    return { ok: false, error: describeDatabaseError(err, "Unable to build backward trace") };
  }
}

export async function getForwardTrace(lotId: string): Promise<
  | { ok: true; data: ForwardTraceReport }
  | { ok: false; error: string }
> {
  try {
    await requirePermission("dispatch", "view");
  } catch (e) {
    return { ok: false, error: authError(e) };
  }
  try {
    const lot = await prismadb.erp_MaterialLots.findUnique({
      where: { id: lotId },
      include: {
        material: { select: { code: true, name: true } },
        supplier: { select: { name: true } },
        grnLines: { take: 1, include: { grn: { select: { grnNumber: true } } } },
        ledgerEntries: { where: { txnType: "RECEIPT" }, select: { qtyDelta: true } },
        issueLines: {
          include: {
            issue: {
              include: {
                batch: {
                  include: {
                    packingBatches: true,
                    dispatch_items: {
                      include: {
                        dispatch: {
                          include: {
                            order: { select: { order_number: true, account: { select: { name: true } } } },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        packingPmLots: {
          include: {
            packingBatch: {
              include: {
                bulkBatch: {
                  include: {
                    dispatch_items: {
                      include: {
                        dispatch: {
                          include: {
                            order: { select: { order_number: true, account: { select: { name: true } } } },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!lot) return { ok: false, error: "Material lot not found." };

    const receivedQty = lot.ledgerEntries.reduce(
      (acc, e) => acc.plus(e.qtyDelta.toString()),
      new Decimal(0)
    );
    const batchMap = new Map<string, ForwardTraceReport["batches"][number]>();

    for (const il of lot.issueLines) {
      const b = il.issue.batch;
      if (!b) continue;
      if (!batchMap.has(b.id)) {
        batchMap.set(b.id, {
          batchNumber: b.batch_number,
          qtyIssued: il.issuedQty.toString(),
          qtyConsumed: il.consumedQty.toString(),
          qaDisposition: b.qaDisposition,
          packingBatches: b.packingBatches.map((pb) => ({
            packingBatchNumber: pb.packingBatchNumber,
            actualPacks: pb.actualPacks.toString(),
            qaStatus: pb.qaStatus,
          })),
          customers: b.dispatch_items.map((di) => ({
            customerName: di.dispatch.order.account?.name ?? null,
            orderNumber: di.dispatch.order.order_number,
            dispatchNumber: di.dispatch.dispatch_number || di.dispatch.id,
            quantity: di.quantity ? di.quantity.toString() : "0",
            invoiceRef: di.dispatch.invoice_ref,
          })),
        });
      }
    }

    for (const pm of lot.packingPmLots) {
      const b = pm.packingBatch.bulkBatch;
      if (!batchMap.has(b.id)) {
        batchMap.set(b.id, {
          batchNumber: b.batch_number,
          qtyIssued: pm.issuedQty.toString(),
          qtyConsumed: pm.consumedQty.toString(),
          qaDisposition: b.qaDisposition,
          packingBatches: [
            {
              packingBatchNumber: pm.packingBatch.packingBatchNumber,
              actualPacks: pm.packingBatch.actualPacks.toString(),
              qaStatus: pm.packingBatch.qaStatus,
            },
          ],
          customers: b.dispatch_items.map((di) => ({
            customerName: di.dispatch.order.account?.name ?? null,
            orderNumber: di.dispatch.order.order_number,
            dispatchNumber: di.dispatch.dispatch_number || di.dispatch.id,
            quantity: di.quantity ? di.quantity.toString() : "0",
            invoiceRef: di.dispatch.invoice_ref,
          })),
        });
      }
    }

    return {
      ok: true,
      data: {
        internalLotNumber: lot.internalLotNumber,
        supplierLotNumber: lot.supplierLotNumber,
        supplierName: lot.supplier?.name ?? null,
        materialCode: lot.material.code,
        materialName: lot.material.name,
        grnNumber: lot.grnLines[0]?.grn.grnNumber ?? null,
        receivedQty: receivedQty.toString(),
        batches: Array.from(batchMap.values()),
      },
    };
  } catch (err) {
    return { ok: false, error: describeDatabaseError(err, "Unable to build forward trace") };
  }
}
