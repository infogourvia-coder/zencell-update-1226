"use server";

import Decimal from "decimal.js";
import { prismadb } from "@/lib/prisma";
import { requirePermission, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { getBusinessTimezone } from "@/lib/business-time-server";
import { computeLotBalance } from "@/lib/erp/stock-math";
import { computeAvailableApprovedStock } from "@/lib/erp/planning-math";
import { computeFgBalance } from "@/lib/erp/fg-traceability";
import {
  groupCurrencyTotals,
  METRIC_DRILLDOWN_ROUTES,
  resolveBusinessDateRange,
  type CurrencyTotal,
  type ExecutiveMetricCard,
  type ReportDateRangeKey,
} from "@/lib/reports/executive-metrics";
import { describeDatabaseError, isMissingSchemaError } from "@/lib/prisma-errors";

export interface ExecutiveOperationsReport {
  timeZone: string;
  rangeKey: ReportDateRangeKey;
  rangeLabel: string;
  metrics: ExecutiveMetricCard[];
  pipelineByCurrency: CurrencyTotal[];
}

export async function getExecutiveOperationsReport(
  rangeKey: ReportDateRangeKey = "today"
): Promise<
  | { state: "ok"; data: ExecutiveOperationsReport }
  | { state: "migrationRequired"; data: null }
  | { state: "error"; data: null; error: string }
> {
  try {
    await requirePermission("reports", "view");
  } catch (e) {
    if (e instanceof AuthenticationError) return { state: "error", data: null, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { state: "error", data: null, error: "Forbidden" };
    throw e;
  }

  try {
    const timeZone = await getBusinessTimezone();
    const range = resolveBusinessDateRange(timeZone, rangeKey);
    const createdAtFilter =
      range.start && range.end ? { gte: range.start, lt: range.end } : undefined;
    const todayUtc = new Date(`${range.dateKey}T00:00:00.000Z`);

    const [
      enquiriesCount,
      newLeadsCount,
      openOpportunities,
      confirmedOrdersCount,
      pendingQuotationsCount,
      plannedPlansCount,
      inProgressBatchesCount,
      completedBatchesCount,
      pendingQcLotsCount,
      pendingQcInspCount,
      pendingQaBatchesCount,
      pendingDispatchCount,
      completedDispatchCount,
      openRequirements,
      batchesWithFg,
    ] = await Promise.all([
      prismadb.crm_Enquiries.count({
        where: createdAtFilter ? { createdAt: createdAtFilter } : undefined,
      }),
      prismadb.crm_Leads.count({
        where: {
          deletedAt: null,
          ...(createdAtFilter ? { createdAt: createdAtFilter } : {}),
        },
      }),
      prismadb.crm_Opportunities.findMany({
        where: {
          deletedAt: null,
          status: "ACTIVE",
        },
        select: { expected_revenue: true, currency: true },
      }),
      prismadb.crm_Orders.count({
        where: {
          status: { in: ["CONFIRMED", "IN_PRODUCTION", "QC_PENDING", "READY_FOR_DISPATCH", "PARTIALLY_DISPATCHED"] },
        },
      }),
      prismadb.crm_Quotations.count({
        where: { status: { in: ["DRAFT", "SENT"] } },
      }),
      prismadb.erp_ProductionPlans.count({
        where: { status: { in: ["DRAFT", "CONFIRMED"] } },
      }),
      prismadb.crm_ManufacturingBatches.count({
        where: { status: "IN_PROGRESS" },
      }),
      prismadb.crm_ManufacturingBatches.count({
        where: {
          status: "COMPLETED",
          ...(createdAtFilter ? { completedAt: createdAtFilter } : {}),
        },
      }),
      prismadb.erp_MaterialLots.count({
        where: { qcStatus: "QC_PENDING" },
      }),
      prismadb.erp_QcInspections.count({
        where: { status: { in: ["PENDING", "UNDER_REVIEW"] } },
      }),
      prismadb.crm_ManufacturingBatches.count({
        where: { qaDisposition: { in: ["PENDING", "HOLD"] } },
      }),
      prismadb.crm_Dispatches.count({
        where: { status: { in: ["PLANNED", "DISPATCHED"] } },
      }),
      prismadb.crm_Dispatches.count({
        where: {
          status: "DELIVERED",
          ...(createdAtFilter ? { delivered_date: createdAtFilter } : {}),
        },
      }),
      prismadb.erp_PlanRequirements.findMany({
        where: { plan: { status: { in: ["CONFIRMED", "IN_PROGRESS"] } } },
        select: { materialId: true, kind: true, requiredQty: true, reservedQty: true },
      }),
      prismadb.crm_ManufacturingBatches.findMany({
        select: {
          id: true,
          fgLedgerEntries: { select: { qtyDelta: true, allocatedDelta: true } },
        },
      }),
    ]);

    // Pipeline totals strictly separated by currency (never summed across currencies)
    const pipelineByCurrency = groupCurrencyTotals(
      openOpportunities.map((o) => ({
        currency: o.currency || "INR",
        amount: o.expected_revenue ? o.expected_revenue.toString() : null,
      }))
    );

    // RM and PM shortages against APPROVED unexpired available stock
    const reqMaterialIds = Array.from(new Set(openRequirements.map((r) => r.materialId)));
    let rmShortages = 0;
    let pmShortages = 0;

    if (reqMaterialIds.length > 0) {
      const lots = await prismadb.erp_MaterialLots.findMany({
        where: { materialId: { in: reqMaterialIds } },
        include: { ledgerEntries: { select: { qtyDelta: true, reservedDelta: true } } },
      });
      const lotsByMat = new Map<string, typeof lots>();
      for (const l of lots) {
        const list = lotsByMat.get(l.materialId) ?? [];
        list.push(l);
        lotsByMat.set(l.materialId, list);
      }

      const requiredByMat = new Map<string, { kind: string; remaining: Decimal }>();
      for (const req of openRequirements) {
        const rem = Decimal.max(
          0,
          new Decimal(req.requiredQty.toString()).minus(req.reservedQty.toString())
        );
        const cur = requiredByMat.get(req.materialId) ?? { kind: req.kind, remaining: new Decimal(0) };
        cur.remaining = cur.remaining.plus(rem);
        requiredByMat.set(req.materialId, cur);
      }

      for (const [matId, info] of Array.from(requiredByMat.entries())) {
        if (info.remaining.lte(0)) continue;
        const avail = computeAvailableApprovedStock(
          (lotsByMat.get(matId) ?? []).map((l) => {
            const bal = computeLotBalance(l.ledgerEntries);
            return {
              id: l.id,
              internalLotNumber: l.internalLotNumber,
              qcStatus: l.qcStatus,
              expiryDate: l.expiryDate,
              onHand: bal.onHand,
              reserved: bal.reserved,
            };
          }),
          todayUtc
        );
        if (avail.availableStock.lt(info.remaining)) {
          if (info.kind === "PM") pmShortages++;
          else rmShortages++;
        }
      }
    }

    const finishedGoodsBatches = batchesWithFg.filter((b) =>
      computeFgBalance(b.fgLedgerEntries).onHand.gt(0)
    ).length;

    const metrics: ExecutiveMetricCard[] = [
      {
        key: "todayEnquiries",
        label: rangeKey === "today" ? "Today's Inquiries" : "Inquiries",
        count: enquiriesCount,
        drillDownHref: METRIC_DRILLDOWN_ROUTES.todayEnquiries,
        category: "crm",
      },
      {
        key: "newLeads",
        label: "New Leads",
        count: newLeadsCount,
        drillDownHref: METRIC_DRILLDOWN_ROUTES.newLeads,
        category: "crm",
      },
      {
        key: "pipelineValue",
        label: "Active Pipeline Opportunities",
        count: openOpportunities.length,
        drillDownHref: METRIC_DRILLDOWN_ROUTES.pipelineValue,
        category: "crm",
        currencyBreakdown: pipelineByCurrency,
      },
      {
        key: "confirmedOrders",
        label: "Confirmed / Open Orders",
        count: confirmedOrdersCount,
        drillDownHref: METRIC_DRILLDOWN_ROUTES.confirmedOrders,
        category: "crm",
      },
      {
        key: "pendingQuotations",
        label: "Pending Quotations",
        count: pendingQuotationsCount,
        drillDownHref: METRIC_DRILLDOWN_ROUTES.pendingQuotations,
        category: "crm",
      },
      {
        key: "productionPlanned",
        label: "Production Planned",
        count: plannedPlansCount,
        drillDownHref: METRIC_DRILLDOWN_ROUTES.productionPlanned,
        category: "planning",
      },
      {
        key: "productionInProgress",
        label: "Batches In Progress",
        count: inProgressBatchesCount,
        drillDownHref: METRIC_DRILLDOWN_ROUTES.productionInProgress,
        category: "planning",
      },
      {
        key: "batchCompletion",
        label: "Batches Completed",
        count: completedBatchesCount,
        drillDownHref: METRIC_DRILLDOWN_ROUTES.batchCompletion,
        category: "planning",
      },
      {
        key: "rmShortages",
        label: "RM Shortages",
        count: rmShortages,
        drillDownHref: METRIC_DRILLDOWN_ROUTES.rmShortages,
        category: "planning",
      },
      {
        key: "pmShortages",
        label: "PM Shortages",
        count: pmShortages,
        drillDownHref: METRIC_DRILLDOWN_ROUTES.pmShortages,
        category: "planning",
      },
      {
        key: "pendingQc",
        label: "Pending QC (Lots + Inspections)",
        count: pendingQcLotsCount + pendingQcInspCount,
        drillDownHref: METRIC_DRILLDOWN_ROUTES.pendingQc,
        category: "quality",
      },
      {
        key: "pendingQaRelease",
        label: "Pending QA Release",
        count: pendingQaBatchesCount,
        drillDownHref: METRIC_DRILLDOWN_ROUTES.pendingQaRelease,
        category: "quality",
      },
      {
        key: "finishedGoodsBatches",
        label: "FG Batches In Stock",
        count: finishedGoodsBatches,
        drillDownHref: METRIC_DRILLDOWN_ROUTES.finishedGoodsBatches,
        category: "dispatch",
      },
      {
        key: "pendingDispatch",
        label: "Pending Dispatch",
        count: pendingDispatchCount,
        drillDownHref: METRIC_DRILLDOWN_ROUTES.pendingDispatch,
        category: "dispatch",
      },
      {
        key: "completedDispatch",
        label: "Completed / Delivered Dispatch",
        count: completedDispatchCount,
        drillDownHref: METRIC_DRILLDOWN_ROUTES.completedDispatch,
        category: "dispatch",
      },
    ];

    return {
      state: "ok",
      data: {
        timeZone,
        rangeKey,
        rangeLabel: range.label,
        metrics,
        pipelineByCurrency,
      },
    };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired", data: null };
    console.error("[EXECUTIVE_OPERATIONS_REPORT]", err);
    return {
      state: "error",
      data: null,
      error: describeDatabaseError(err, "Unable to load executive operations metrics"),
    };
  }
}
