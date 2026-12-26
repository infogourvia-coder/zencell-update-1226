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
import { computeLotBalance, validateStockMovement } from "@/lib/erp/stock-math";
import {
  computeAvailableApprovedStock,
  computeShortageSummary,
  OPEN_PO_STATUSES,
  scaleFormulaLineRequirement,
  suggestFefoAllocations,
} from "@/lib/erp/planning-math";
import { serializeDecimals, serializeDecimalsList } from "@/lib/serialize-decimals";
import { describeDatabaseError, isMissingSchemaError } from "@/lib/prisma-errors";

const planLineInputSchema = z.object({
  productId: z.string().uuid(),
  formulationId: z.string().uuid(),
  batchSize: z.coerce.number().positive("Batch size must be positive"),
  batchCount: z.coerce.number().int().min(1).max(1000),
  notes: z.string().trim().max(500).optional().nullable(),
});

const createPlanSchema = z
  .object({
    sourceType: z.enum(["SALES_ORDER", "INTERNAL"]),
    orderId: z.string().uuid().optional().nullable().or(z.literal("")),
    assignedTo: z.string().uuid().optional().nullable().or(z.literal("")),
    plannedStartDate: z.string().optional().nullable(),
    plannedEndDate: z.string().optional().nullable(),
    reason: z.string().trim().max(500).optional().nullable(),
    notes: z.string().trim().max(1500).optional().nullable(),
    lines: z.array(planLineInputSchema).min(1, "Add at least one product line"),
  })
  .superRefine((val, ctx) => {
    if (val.sourceType === "SALES_ORDER" && !val.orderId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["orderId"],
        message: "Select a confirmed sales order for a Sales Order plan.",
      });
    }
    if (val.sourceType === "INTERNAL" && !val.reason?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "Reason is required for an internal production plan.",
      });
    }
  });

const updatePlanSchema = z.object({
  planId: z.string().uuid(),
  status: z.enum(["DRAFT", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).optional(),
  assignedTo: z.string().uuid().optional().nullable().or(z.literal("")),
  plannedStartDate: z.string().optional().nullable(),
  plannedEndDate: z.string().optional().nullable(),
  actualStartDate: z.string().optional().nullable(),
  actualEndDate: z.string().optional().nullable(),
  notes: z.string().trim().max(1500).optional().nullable(),
});

function authError(e: unknown) {
  if (e instanceof AuthenticationError) return "Unauthorized";
  if (e instanceof AuthorizationError) return "Forbidden";
  throw e;
}

export async function getPlanningLookups() {
  try {
    await requirePermission("production", "view");
  } catch (e) {
    return { state: "error" as const, error: authError(e) };
  }

  try {
    const [orders, formulations, staff] = await Promise.all([
      prismadb.crm_Orders.findMany({
        where: { status: { notIn: ["CANCELLED"] } },
        select: { id: true, order_number: true, status: true },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prismadb.erp_Formulations.findMany({
        where: { status: "APPROVED" },
        include: {
          product: { select: { id: true, name: true, sku: true } },
          uom: { select: { id: true, code: true } },
        },
        orderBy: [{ productId: "asc" }, { versionNumber: "desc" }],
      }),
      prismadb.users.findMany({
        where: { active: true },
        select: { id: true, name: true, email: true, department: true },
        orderBy: { name: "asc" },
        take: 100,
      }),
    ]);
    return {
      state: "ok" as const,
      orders,
      formulations: serializeDecimalsList(formulations),
      staff,
    };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const };
    console.error("[GET_PLANNING_LOOKUPS]", err);
    return { state: "error" as const, error: describeDatabaseError(err, "Unable to load planning lookups") };
  }
}

export async function listProductionPlans() {
  try {
    await requirePermission("production", "view");
  } catch (e) {
    return { state: "error" as const, data: [], error: authError(e) };
  }

  try {
    const rows = await prismadb.erp_ProductionPlans.findMany({
      include: {
        order: { select: { id: true, order_number: true, status: true } },
        lines: {
          include: {
            product: { select: { id: true, name: true, sku: true } },
            uom: { select: { id: true, code: true } },
            productionOrder: { select: { id: true, productionOrderNumber: true, status: true } },
          },
        },
        requirements: {
          orderBy: [{ kind: "asc" }, { materialCode: "asc" }],
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return { state: "ok" as const, data: serializeDecimalsList(rows) };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    console.error("[LIST_PRODUCTION_PLANS]", err);
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load production plans") };
  }
}

export async function getProductionPlanWithShortages(planId: string) {
  try {
    await requirePermission("production", "view");
  } catch (e) {
    return { state: "error" as const, data: null, error: authError(e) };
  }

  try {
    const plan = await prismadb.erp_ProductionPlans.findUnique({
      where: { id: planId },
      include: {
        order: { select: { id: true, order_number: true, status: true } },
        lines: {
          include: {
            product: { select: { id: true, name: true, sku: true } },
            formulation: { select: { id: true, versionNumber: true, status: true } },
            uom: { select: { id: true, code: true } },
            productionOrder: { select: { id: true, productionOrderNumber: true, status: true } },
          },
        },
        requirements: {
          orderBy: [{ kind: "asc" }, { materialCode: "asc" }],
        },
      },
    });
    if (!plan) return { state: "error" as const, data: null, error: "Production plan not found." };

    const materialIds = Array.from(new Set(plan.requirements.map((r) => r.materialId)));
    const tz = await getBusinessTimezone();
    const { dateKey: todayDateKey } = getTodayRangeInTimeZone(tz, new Date());
    const todayStart = new Date(`${todayDateKey}T00:00:00.000Z`);

    const [lots, openPoLines] =
      materialIds.length === 0
        ? [[], []]
        : await Promise.all([
            prismadb.erp_MaterialLots.findMany({
              where: { materialId: { in: materialIds } },
              include: { ledgerEntries: { select: { qtyDelta: true, reservedDelta: true } } },
              orderBy: [{ expiryDate: "asc" }, { createdAt: "asc" }],
            }),
            prismadb.erp_PurchaseOrderLines.findMany({
              where: {
                materialId: { in: materialIds },
                po: { status: { in: [...OPEN_PO_STATUSES] } },
              },
              select: { materialId: true, orderedQty: true, receivedQty: true },
            }),
          ]);

    const lotsByMaterial = new Map<string, typeof lots>();
    for (const lot of lots) {
      const list = lotsByMaterial.get(lot.materialId) ?? [];
      list.push(lot);
      lotsByMaterial.set(lot.materialId, list);
    }

    const openPoByMaterial = new Map<string, Decimal>();
    for (const line of openPoLines) {
      const pending = Decimal.max(
        0,
        new Decimal(line.orderedQty.toString()).minus(line.receivedQty.toString())
      );
      openPoByMaterial.set(
        line.materialId,
        (openPoByMaterial.get(line.materialId) ?? new Decimal(0)).plus(pending)
      );
    }

    const enrichedRequirements = plan.requirements.map((req) => {
      const matLots = (lotsByMaterial.get(req.materialId) ?? []).map((l) => {
        const bal = computeLotBalance(l.ledgerEntries);
        return {
          id: l.id,
          internalLotNumber: l.internalLotNumber,
          qcStatus: l.qcStatus,
          expiryDate: l.expiryDate,
          createdAt: l.createdAt,
          onHand: bal.onHand,
          reserved: bal.reserved,
        };
      });
      const avail = computeAvailableApprovedStock(matLots, todayStart);
      const openPoQty = openPoByMaterial.get(req.materialId) ?? new Decimal(0);
      const remainingToReserve = Decimal.max(
        0,
        new Decimal(req.requiredQty.toString()).minus(req.reservedQty.toString())
      );
      const shortage = computeShortageSummary({
        requiredQty: remainingToReserve,
        availableStock: avail.availableStock,
        openPoQty,
      });
      const fefo = suggestFefoAllocations(remainingToReserve, matLots, todayStart);

      return {
        ...serializeDecimals(req),
        availableStock: avail.availableStock.toNumber(),
        qcPendingOnHand: avail.qcPendingOnHand.toNumber(),
        holdOrRejectedOnHand: avail.holdOrRejectedOnHand.toNumber(),
        expiredOnHand: avail.expiredOnHand.toNumber(),
        openPoQty: openPoQty.toNumber(),
        shortageQty: shortage.shortageQty.toNumber(),
        netShortageAfterOpenPo: shortage.netShortageAfterOpenPo.toNumber(),
        fefoSuggestions: fefo.allocations.map((a) => ({
          lotId: a.lotId,
          internalLotNumber: a.internalLotNumber,
          expiryDate: a.expiryDate,
          allocateQty: a.allocateQty.toNumber(),
          availableBefore: a.availableBefore.toNumber(),
        })),
      };
    });

    return {
      state: "ok" as const,
      data: {
        ...serializeDecimals(plan),
        requirements: enrichedRequirements,
      },
    };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: null };
    console.error("[GET_PLAN_WITH_SHORTAGES]", err);
    return { state: "error" as const, data: null, error: describeDatabaseError(err, "Unable to compute plan shortages") };
  }
}

export async function createProductionPlan(raw: z.input<typeof createPlanSchema>) {
  let actor;
  try {
    actor = await requirePermission("production", "create");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }

  const parsed = createPlanSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid plan input" };
  }
  const d = parsed.data;

  try {
    const plan = await prismadb.$transaction(async (tx) => {
      if (d.sourceType === "SALES_ORDER" && d.orderId) {
        const order = await tx.crm_Orders.findUnique({
          where: { id: d.orderId },
          select: { id: true, status: true },
        });
        if (!order || order.status === "CANCELLED") {
          throw new Error("ORDER_INVALID");
        }
      }

      const planNumber = await nextSeriesNumber("PRODUCTION_PLAN", { tx });

      const createdPlan = await tx.erp_ProductionPlans.create({
        data: {
          planNumber,
          sourceType: d.sourceType,
          orderId: d.sourceType === "SALES_ORDER" ? d.orderId || null : null,
          status: "CONFIRMED",
          assignedTo: d.assignedTo || null,
          plannedStartDate: d.plannedStartDate ? new Date(d.plannedStartDate) : null,
          plannedEndDate: d.plannedEndDate ? new Date(d.plannedEndDate) : null,
          reason: d.reason || null,
          notes: d.notes || null,
          createdBy: actor.id,
          updatedBy: actor.id,
        },
      });

      for (const line of d.lines) {
        const formula = await tx.erp_Formulations.findUnique({
          where: { id: line.formulationId },
          include: {
            uom: true,
            lines: {
              include: {
                uom: true,
                material: { include: { uom: true } },
              },
            },
          },
        });
        if (!formula || formula.productId !== line.productId) {
          throw new Error("FORMULA_NOT_FOUND");
        }
        // Only APPROVED formulations may be used for planning!
        if (formula.status !== "APPROVED") {
          throw new Error("FORMULA_NOT_APPROVED");
        }

        const totalPlannedQty = new Decimal(line.batchSize)
          .mul(line.batchCount)
          .toDecimalPlaces(3, Decimal.ROUND_HALF_UP);

        const createdLine = await tx.erp_ProductionPlanLines.create({
          data: {
            planId: createdPlan.id,
            productId: line.productId,
            formulationId: formula.id,
            formulaVersion: formula.versionNumber,
            standardBatchSize: formula.standardBatchSize,
            batchSize: new Decimal(line.batchSize).toDecimalPlaces(3, Decimal.ROUND_HALF_UP),
            batchCount: line.batchCount,
            totalPlannedQty,
            uomId: formula.uomId,
            notes: line.notes || null,
          },
        });

        // Snapshot scaled requirements onto the plan (in each material's stock UoM)
        for (const fLine of formula.lines) {
          const scaled = scaleFormulaLineRequirement({
            bomQuantity: fLine.quantity.toString(),
            bomUom: fLine.uom,
            stockUom: fLine.material.uom,
            standardBatchSize: formula.standardBatchSize.toString(),
            targetBatchSize: line.batchSize,
            batchCount: line.batchCount,
            wastagePct: fLine.wastagePct.toString(),
          });

          await tx.erp_PlanRequirements.create({
            data: {
              planId: createdPlan.id,
              planLineId: createdLine.id,
              materialId: fLine.materialId,
              materialCode: fLine.material.code,
              materialName: fLine.material.name,
              kind: fLine.kind,
              baseQty: scaled.baseQty,
              scaledQty: scaled.scaledQty,
              wastagePct: scaled.wastagePct,
              wastageQty: scaled.wastageQty,
              requiredQty: scaled.requiredQty,
              reservedQty: new Decimal(0),
              uomId: fLine.material.uomId,
              uomCode: fLine.material.uom.code,
            },
          });
        }
      }

      return createdPlan;
    });

    await writeAuditLog({
      entityType: "production_plan",
      entityId: plan.id,
      action: "created",
      changes: [
        { field: "planNumber", old: null, new: plan.planNumber },
        { field: "sourceType", old: null, new: d.sourceType },
      ],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/planning", "page");
    return { ok: true as const, id: plan.id, planNumber: plan.planNumber };
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "ORDER_INVALID") {
        return { ok: false as const, error: "Selected sales order does not exist or is cancelled." };
      }
      if (err.message === "FORMULA_NOT_FOUND") {
        return { ok: false as const, error: "Selected formulation was not found for this product." };
      }
      if (err.message === "FORMULA_NOT_APPROVED") {
        return { ok: false as const, error: "Only APPROVED formulations can be used for production planning." };
      }
      if (err.name === "IncompatibleUomError") {
        return { ok: false as const, error: err.message };
      }
    }
    console.error("[CREATE_PRODUCTION_PLAN]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to create production plan") };
  }
}

export async function updatePlanScheduleAndStatus(raw: z.input<typeof updatePlanSchema>) {
  let actor;
  try {
    actor = await requirePermission("production", "edit");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }

  const parsed = updatePlanSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid schedule update" };
  }
  const d = parsed.data;

  try {
    const existing = await prismadb.erp_ProductionPlans.findUnique({ where: { id: d.planId } });
    if (!existing) return { ok: false as const, error: "Production plan not found." };

    const updated = await prismadb.erp_ProductionPlans.update({
      where: { id: d.planId },
      data: {
        status: d.status ?? existing.status,
        assignedTo: d.assignedTo === undefined ? existing.assignedTo : d.assignedTo || null,
        plannedStartDate:
          d.plannedStartDate === undefined
            ? existing.plannedStartDate
            : d.plannedStartDate
              ? new Date(d.plannedStartDate)
              : null,
        plannedEndDate:
          d.plannedEndDate === undefined
            ? existing.plannedEndDate
            : d.plannedEndDate
              ? new Date(d.plannedEndDate)
              : null,
        actualStartDate:
          d.actualStartDate === undefined
            ? existing.actualStartDate
            : d.actualStartDate
              ? new Date(d.actualStartDate)
              : null,
        actualEndDate:
          d.actualEndDate === undefined
            ? existing.actualEndDate
            : d.actualEndDate
              ? new Date(d.actualEndDate)
              : null,
        notes: d.notes === undefined ? existing.notes : d.notes,
        updatedBy: actor.id,
      },
    });

    await writeAuditLog({
      entityType: "production_plan",
      entityId: updated.id,
      action: "updated",
      changes: [{ field: "status", old: existing.status, new: updated.status }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/planning", "page");
    return { ok: true as const };
  } catch (err) {
    console.error("[UPDATE_PLAN_SCHEDULE]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to update production plan") };
  }
}

/**
 * Reserves approved unexpired stock in FEFO order using row-level locks on
 * `erp_MaterialLots` so concurrent reservations cannot over-reserve a lot.
 */
export async function reserveMaterialsForPlan(planId: string) {
  let actor;
  try {
    actor = await requirePermission("production", "edit");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }

  try {
    const tz = await getBusinessTimezone();
    const { dateKey: todayDateKey } = getTodayRangeInTimeZone(tz, new Date());
    const todayStart = new Date(`${todayDateKey}T00:00:00.000Z`);

    const summary = await prismadb.$transaction(async (tx) => {
      const plan = await tx.erp_ProductionPlans.findUnique({
        where: { id: planId },
        include: { requirements: true },
      });
      if (!plan) throw new Error("NOT_FOUND");
      if (plan.status === "CANCELLED") throw new Error("CANCELLED");

      let totalReservedCount = 0;
      const shortages: Array<{ materialCode: string; remainingQty: number }> = [];

      for (const req of plan.requirements) {
        const remaining = Decimal.max(
          0,
          new Decimal(req.requiredQty.toString()).minus(req.reservedQty.toString())
        );
        if (remaining.lte(0)) continue;

        const eligibleLots = await tx.erp_MaterialLots.findMany({
          where: { materialId: req.materialId, qcStatus: "APPROVED" },
          include: { ledgerEntries: { select: { qtyDelta: true, reservedDelta: true } } },
          orderBy: [{ expiryDate: "asc" }, { createdAt: "asc" }],
        });

        const fefo = suggestFefoAllocations(
          remaining,
          eligibleLots.map((l) => {
            const bal = computeLotBalance(l.ledgerEntries);
            return {
              id: l.id,
              internalLotNumber: l.internalLotNumber,
              qcStatus: l.qcStatus,
              expiryDate: l.expiryDate,
              createdAt: l.createdAt,
              onHand: bal.onHand,
              reserved: bal.reserved,
            };
          }),
          todayStart
        );

        let reservedForThisReq = new Decimal(0);

        for (const alloc of fefo.allocations) {
          // Lock lot row and re-verify balance inside transaction
          await tx.$queryRaw`
            SELECT "id" FROM "erp_MaterialLots" WHERE "id" = ${alloc.lotId}::uuid FOR UPDATE
          `;
          const freshEntries = await tx.erp_StockLedger.findMany({
            where: { lotId: alloc.lotId },
            select: { qtyDelta: true, reservedDelta: true },
          });
          const freshBal = computeLotBalance(freshEntries);
          const check = validateStockMovement(freshBal, {
            qtyDelta: new Decimal(0),
            reservedDelta: alloc.allocateQty,
          });
          if (!check.ok) continue;

          await tx.erp_StockLedger.create({
            data: {
              lotId: alloc.lotId,
              materialId: req.materialId,
              txnType: "RESERVE",
              qtyDelta: new Decimal(0),
              reservedDelta: alloc.allocateQty,
              uomId: req.uomId,
              referenceType: "PRODUCTION_PLAN",
              referenceId: plan.id,
              reason: `FEFO reservation for plan ${plan.planNumber}`,
              createdBy: actor.id,
            },
          });
          reservedForThisReq = reservedForThisReq.plus(alloc.allocateQty);
          totalReservedCount++;
        }

        if (reservedForThisReq.gt(0)) {
          await tx.erp_PlanRequirements.update({
            where: { id: req.id },
            data: {
              reservedQty: new Decimal(req.reservedQty.toString())
                .plus(reservedForThisReq)
                .toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
            },
          });
        }

        const stillShort = remaining.minus(reservedForThisReq);
        if (stillShort.gt(0)) {
          shortages.push({
            materialCode: req.materialCode,
            remainingQty: stillShort.toDecimalPlaces(4, Decimal.ROUND_HALF_UP).toNumber(),
          });
        }
      }

      return { totalReservedCount, shortages };
    });

    await writeAuditLog({
      entityType: "production_plan",
      entityId: planId,
      action: "updated",
      changes: [
        { field: "reservationsCreated", old: null, new: summary.totalReservedCount },
      ],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/planning", "page");
    revalidatePath("/[locale]/(routes)/erp/inventory", "page");
    return { ok: true as const, ...summary };
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return { ok: false as const, error: "Production plan not found." };
    }
    if (err instanceof Error && err.message === "CANCELLED") {
      return { ok: false as const, error: "Cannot reserve materials for a cancelled plan." };
    }
    console.error("[RESERVE_MATERIALS_FOR_PLAN]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to reserve materials") };
  }
}

/**
 * Generates a Production Order strictly once per plan line. Enforced by both a
 * pre-check and the DB unique constraint on `erp_ProductionOrders.planLineId`.
 */
export async function generateProductionOrderForPlanLine(planLineId: string) {
  let actor;
  try {
    actor = await requirePermission("production", "create");
  } catch (e) {
    return { ok: false as const, error: authError(e) };
  }

  try {
    const existing = await prismadb.erp_ProductionOrders.findUnique({
      where: { planLineId },
      select: { id: true, productionOrderNumber: true },
    });
    if (existing) {
      return {
        ok: true as const,
        alreadyExists: true,
        id: existing.id,
        productionOrderNumber: existing.productionOrderNumber,
      };
    }

    const created = await prismadb.$transaction(async (tx) => {
      const planLine = await tx.erp_ProductionPlanLines.findUnique({
        where: { id: planLineId },
        include: { plan: true },
      });
      if (!planLine) throw new Error("LINE_NOT_FOUND");
      if (planLine.plan.status === "CANCELLED") throw new Error("PLAN_CANCELLED");

      const prodOrderNo = await nextSeriesNumber("PRODUCTION_ORDER", { tx });
      return tx.erp_ProductionOrders.create({
        data: {
          productionOrderNumber: prodOrderNo,
          planLineId: planLine.id,
          orderId: planLine.plan.orderId,
          productId: planLine.productId,
          formulationId: planLine.formulationId,
          batchSize: planLine.batchSize,
          batchCount: planLine.batchCount,
          totalPlannedQty: planLine.totalPlannedQty,
          uomId: planLine.uomId,
          status: "PLANNED",
          assignedTo: planLine.plan.assignedTo,
          plannedStartDate: planLine.plan.plannedStartDate,
          plannedEndDate: planLine.plan.plannedEndDate,
          notes: planLine.notes,
          createdBy: actor.id,
          updatedBy: actor.id,
        },
      });
    });

    await writeAuditLog({
      entityType: "production_order",
      entityId: created.id,
      action: "created",
      changes: [
        { field: "productionOrderNumber", old: null, new: created.productionOrderNumber },
        { field: "planLineId", old: null, new: planLineId },
      ],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/planning", "page");
    return {
      ok: true as const,
      alreadyExists: false,
      id: created.id,
      productionOrderNumber: created.productionOrderNumber,
    };
  } catch (err) {
    // Handle concurrent double-click race via unique constraint recovery
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      const winner = await prismadb.erp_ProductionOrders.findUnique({
        where: { planLineId },
        select: { id: true, productionOrderNumber: true },
      });
      if (winner) {
        return {
          ok: true as const,
          alreadyExists: true,
          id: winner.id,
          productionOrderNumber: winner.productionOrderNumber,
        };
      }
    }
    if (err instanceof Error && err.message === "LINE_NOT_FOUND") {
      return { ok: false as const, error: "Plan line not found." };
    }
    if (err instanceof Error && err.message === "PLAN_CANCELLED") {
      return { ok: false as const, error: "Cannot generate production order for a cancelled plan." };
    }
    console.error("[GENERATE_PRODUCTION_ORDER]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to generate production order") };
  }
}

export async function listProductionOrders() {
  try {
    await requirePermission("production", "view");
  } catch (e) {
    return { state: "error" as const, data: [], error: authError(e) };
  }
  try {
    const rows = await prismadb.erp_ProductionOrders.findMany({
      include: {
        product: { select: { id: true, name: true, sku: true } },
        uom: { select: { code: true } },
        order: { select: { id: true, order_number: true } },
        formulation: { select: { versionNumber: true } },
        planLine: { select: { plan: { select: { id: true, planNumber: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 150,
    });
    return { state: "ok" as const, data: serializeDecimalsList(rows) };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    console.error("[LIST_PRODUCTION_ORDERS]", err);
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load production orders") };
  }
}
