"use server";

import { prismadb } from "@/lib/prisma";
import { requireAuthenticated } from "@/lib/authz";
import { calculatePercentage } from "@/lib/dashboard-metrics";
import { STAGE_LABELS } from "@/lib/orders/workflow";
import {
  DEFAULT_BUSINESS_TIMEZONE,
  getTodayRangeInTimeZone,
} from "@/lib/business-time";
import { getBusinessTimezone } from "@/lib/business-time-server";
import { describeDatabaseError, isMissingSchemaError } from "@/lib/prisma-errors";

export type OverviewState = "ok" | "migrationRequired" | "error";

export type OverdueTaskSummary = {
  id: string;
  orderId: string;
  orderNumber: string;
  stage: string;
  stageLabel: string;
  status: string;
  assigneeName: string;
  dueAt: string;
  productSummary: string | null;
};

export type StageAvgEntry = {
  stage: string;
  stageLabel: string;
  avgHours: number;
  count: number;
};

export type ManagementOverview = {
  state: OverviewState;
  /** True ONLY when Prisma returned P2021 (missing table) or P2022 (missing column). */
  migrationRequired: boolean;
  /** Actionable non-secret message when state is "error". */
  errorMessage: string | null;
  timezone: string;
  todayDateKey: string;
  today: {
    overdueTasksCount: number;
    overdueTasks: OverdueTaskSummary[];
    blockedOrdersCount: number;
    qcHoldsCount: number;
    readyToDispatchCount: number;
    uncontactedEnquiriesCount: number;
    todayEnquiriesCount: number;
    pendingPosCount: number;
  };
  metrics: {
    avgEnquiryResponseHours: number | null;
    enquiryConversionPct: number;
    onTimeDispatchPct: number;
    qcFailureRatePct: number;
    repeatOrdersPct: number;
    avgHoursPerStage: StageAvgEntry[];
  };
};

export type MyTodayTasksResult = {
  state: OverviewState;
  count: number | null;
  errorMessage: string | null;
};

function makeEmptyOverview(
  state: OverviewState,
  errorMessage: string | null,
  timeZone: string = DEFAULT_BUSINESS_TIMEZONE,
  now: Date = new Date()
): ManagementOverview {
  const todayRange = getTodayRangeInTimeZone(timeZone, now);
  return {
    state,
    migrationRequired: state === "migrationRequired",
    errorMessage,
    timezone: todayRange.timeZone,
    todayDateKey: todayRange.dateKey,
    today: {
      overdueTasksCount: 0,
      overdueTasks: [],
      blockedOrdersCount: 0,
      qcHoldsCount: 0,
      readyToDispatchCount: 0,
      uncontactedEnquiriesCount: 0,
      todayEnquiriesCount: 0,
      pendingPosCount: 0,
    },
    metrics: {
      avgEnquiryResponseHours: null,
      enquiryConversionPct: 0,
      onTimeDispatchPct: 0,
      qcFailureRatePct: 0,
      repeatOrdersPct: 0,
      avgHoursPerStage: [],
    },
  };
}

function toNumber(v: unknown): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (typeof v === "bigint") return Number(v);
  if (typeof v === "string") {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

export async function getManagementOverview(): Promise<ManagementOverview> {
  const user = await requireAuthenticated();
  const now = new Date();
  if (user.role !== "admin" && user.role !== "manager") {
    return makeEmptyOverview("ok", null, DEFAULT_BUSINESS_TIMEZONE, now);
  }

  let activeTimeZone = DEFAULT_BUSINESS_TIMEZONE;
  try {
    activeTimeZone = await getBusinessTimezone();
    const todayRange = getTodayRangeInTimeZone(activeTimeZone, now);

    const [
      overdueTasksRaw,
      overdueTasksCount,
      blockedOrdersCount,
      qcHoldsCount,
      readyToDispatchCount,
      uncontactedEnquiriesCount,
      todayEnquiriesCount,
      pendingPosCount,
      totalEnquiriesCount,
      wonEnquiriesCount,
      totalOrdersCount,
      convertedOrdersCount,
      qcHoldOrdersCount,
      qcTasksTotal,
      qcTasksFailed,
      responseAggRows,
      dispatchAggRows,
      repeatAggRows,
      stageAggRows,
    ] = await Promise.all([
      prismadb.crm_OrderTasks.findMany({
        where: {
          due_at: { lt: now },
          status: { not: "DONE" },
        },
        orderBy: { due_at: "asc" },
        take: 10,
        select: {
          id: true,
          orderId: true,
          stage: true,
          status: true,
          due_at: true,
          product_summary: true,
          order: { select: { order_number: true } },
          assignee: { select: { name: true, email: true } },
        },
      }),
      prismadb.crm_OrderTasks.count({
        where: {
          due_at: { lt: now },
          status: { not: "DONE" },
        },
      }),
      prismadb.crm_Orders.count({
        where: {
          OR: [
            { status: "QC_HOLD" },
            { order_tasks: { some: { status: "BLOCKED" } } },
          ],
        },
      }),
      prismadb.crm_Orders.count({
        where: {
          qc_hold_reason: { not: null },
          qa_released: false,
        },
      }),
      prismadb.crm_Orders.count({
        where: {
          qa_released: true,
          status: { notIn: ["DELIVERED", "CANCELLED"] },
        },
      }),
      prismadb.crm_Enquiries.count({
        where: {
          status: "NEW",
          notes: { none: {} },
        },
      }),
      prismadb.crm_Enquiries.count({
        where: {
          createdAt: {
            gte: todayRange.start,
            lt: todayRange.end,
          },
        },
      }),
      prismadb.crm_IncomingPurchaseOrders.count({
        where: { status: "PENDING_REVIEW" },
      }),
      prismadb.crm_Enquiries.count(),
      prismadb.crm_Enquiries.count({ where: { status: "WON" } }),
      prismadb.crm_Orders.count(),
      prismadb.crm_Orders.count({ where: { source_enquiry_id: { not: null } } }),
      prismadb.crm_Orders.count({ where: { qc_hold_reason: { not: null } } }),
      prismadb.crm_OrderTasks.count({ where: { stage: "QC" } }),
      prismadb.crm_OrderTasks.count({ where: { stage: "QC", status: "BLOCKED" } }),
      prismadb.$queryRaw<Array<{ avg_hours: number | string | null }>>`
        SELECT AVG(EXTRACT(EPOCH FROM (fn.first_note_at - e."createdAt")) / 3600.0) AS avg_hours
        FROM "crm_Enquiries" e
        INNER JOIN (
          SELECT "enquiry_id", MIN("createdAt") AS first_note_at
          FROM "crm_EnquiryNotes"
          GROUP BY "enquiry_id"
        ) fn ON fn."enquiry_id" = e."id"
        WHERE fn.first_note_at >= e."createdAt"
      `,
      prismadb.$queryRaw<Array<{ dispatched_with_date: bigint | number; on_time_dispatched: bigint | number }>>`
        SELECT
          COUNT(*) FILTER (
            WHERE "actual_dispatch_date" IS NOT NULL AND "expected_dispatch_date" IS NOT NULL
          ) AS dispatched_with_date,
          COUNT(*) FILTER (
            WHERE "actual_dispatch_date" IS NOT NULL
              AND "expected_dispatch_date" IS NOT NULL
              AND "actual_dispatch_date" <= "expected_dispatch_date"
          ) AS on_time_dispatched
        FROM "crm_Orders"
      `,
      prismadb.$queryRaw<Array<{ total_accounts: bigint | number; repeat_accounts: bigint | number }>>`
        SELECT
          COUNT(*) AS total_accounts,
          COUNT(*) FILTER (WHERE order_count > 1) AS repeat_accounts
        FROM (
          SELECT "accountId", COUNT(*) AS order_count
          FROM "crm_Orders"
          WHERE "accountId" IS NOT NULL
          GROUP BY "accountId"
        ) acct_orders
      `,
      prismadb.$queryRaw<Array<{ stage: string; avg_hours: number | string | null; cnt: bigint | number }>>`
        SELECT
          "stage"::text AS stage,
          AVG(EXTRACT(EPOCH FROM ("completed_at" - COALESCE("started_at", "createdAt"))) / 3600.0) AS avg_hours,
          COUNT(*) AS cnt
        FROM "crm_OrderTasks"
        WHERE "status" = 'DONE'
          AND "completed_at" IS NOT NULL
          AND "completed_at" >= COALESCE("started_at", "createdAt")
        GROUP BY "stage"
        ORDER BY "stage" ASC
      `,
    ]);

    const rawAvgResponse = responseAggRows?.[0]?.avg_hours;
    const avgEnquiryResponseHours =
      rawAvgResponse !== null && rawAvgResponse !== undefined
        ? round1(Math.max(0, toNumber(rawAvgResponse)))
        : null;

    const conversionNumerator = Math.max(wonEnquiriesCount, convertedOrdersCount);
    const dispatchedWithDate = toNumber(dispatchAggRows?.[0]?.dispatched_with_date);
    const onTimeDispatched = toNumber(dispatchAggRows?.[0]?.on_time_dispatched);
    const totalAccountsWithOrders = toNumber(repeatAggRows?.[0]?.total_accounts);
    const repeatAccounts = toNumber(repeatAggRows?.[0]?.repeat_accounts);

    const avgHoursPerStage: StageAvgEntry[] = (stageAggRows ?? []).map((row) => ({
      stage: row.stage,
      stageLabel: STAGE_LABELS[row.stage] ?? row.stage,
      avgHours: round1(Math.max(0, toNumber(row.avg_hours))),
      count: toNumber(row.cnt),
    }));

    const qcDenom = Math.max(qcTasksTotal, totalOrdersCount);
    const qcNum = Math.max(qcTasksFailed, qcHoldOrdersCount);

    return {
      state: "ok",
      migrationRequired: false,
      errorMessage: null,
      timezone: todayRange.timeZone,
      todayDateKey: todayRange.dateKey,
      today: {
        overdueTasksCount,
        overdueTasks: overdueTasksRaw.map((t) => ({
          id: t.id,
          orderId: t.orderId,
          orderNumber: t.order?.order_number ?? "-",
          stage: t.stage,
          stageLabel: STAGE_LABELS[t.stage] ?? t.stage,
          status: t.status,
          assigneeName: t.assignee?.name || t.assignee?.email || "Unassigned",
          dueAt: t.due_at ? new Date(t.due_at).toISOString() : "",
          productSummary: t.product_summary ?? null,
        })),
        blockedOrdersCount,
        qcHoldsCount,
        readyToDispatchCount,
        uncontactedEnquiriesCount,
        todayEnquiriesCount,
        pendingPosCount,
      },
      metrics: {
        avgEnquiryResponseHours,
        enquiryConversionPct: calculatePercentage(conversionNumerator, totalEnquiriesCount),
        onTimeDispatchPct: calculatePercentage(onTimeDispatched, dispatchedWithDate),
        qcFailureRatePct: calculatePercentage(qcNum, qcDenom),
        repeatOrdersPct: calculatePercentage(repeatAccounts, totalAccountsWithOrders),
        avgHoursPerStage,
      },
    };
  } catch (err) {
    if (isMissingSchemaError(err)) {
      console.warn("[GET_MANAGEMENT_OVERVIEW_MIGRATION_REQUIRED]", err);
      return makeEmptyOverview("migrationRequired", null, activeTimeZone, now);
    }
    console.error("[GET_MANAGEMENT_OVERVIEW_ERROR]", err);
    return makeEmptyOverview(
      "error",
      describeDatabaseError(err, "Unable to load dashboard overview"),
      activeTimeZone,
      now
    );
  }
}

export async function getMyTodayTasksCount(): Promise<MyTodayTasksResult> {
  const user = await requireAuthenticated();
  try {
    const count = await prismadb.crm_OrderTasks.count({
      where: {
        assigned_to: user.id,
        status: { not: "DONE" },
      },
    });
    return { state: "ok", count, errorMessage: null };
  } catch (err) {
    if (isMissingSchemaError(err)) {
      console.warn("[GET_MY_TODAY_TASKS_MIGRATION_REQUIRED]", err);
      return {
        state: "migrationRequired",
        count: null,
        errorMessage: "Order task table is pending database migration.",
      };
    }
    console.error("[GET_MY_TODAY_TASKS_ERROR]", err);
    return {
      state: "error",
      count: null,
      errorMessage: describeDatabaseError(err, "Unable to load your tasks"),
    };
  }
}
