import Decimal from "decimal.js";
import { getTodayRangeInTimeZone } from "@/lib/business-time";

export type ReportDateRangeKey = "today" | "7d" | "30d" | "all";

export interface CurrencyTotal {
  currency: string;
  total: string;
}

/**
 * Groups monetary values STRICTLY by currency using exact Decimal math.
 * Never adds different currencies together without explicit conversion.
 */
export function groupCurrencyTotals(
  rows: Array<{ currency?: string | null; amount?: Decimal | number | string | null }>
): CurrencyTotal[] {
  const map = new Map<string, Decimal>();
  for (const row of rows) {
    if (row.amount === null || row.amount === undefined) continue;
    const code = (row.currency || "INR").trim().toUpperCase();
    const val = new Decimal(row.amount);
    if (!val.isFinite()) continue;
    map.set(code, (map.get(code) ?? new Decimal(0)).plus(val));
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, total]) => ({
      currency,
      total: total.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2),
    }));
}

export function resolveBusinessDateRange(
  timeZone: string,
  range: ReportDateRangeKey = "today",
  now: Date = new Date()
): { start: Date | null; end: Date | null; label: string; dateKey: string } {
  const today = getTodayRangeInTimeZone(timeZone, now);
  if (range === "all") {
    return { start: null, end: null, label: "All Time", dateKey: today.dateKey };
  }
  if (range === "today") {
    return { start: today.start, end: today.end, label: `Today (${today.dateKey})`, dateKey: today.dateKey };
  }
  const days = range === "7d" ? 7 : 30;
  const start = new Date(today.end.getTime() - days * 24 * 60 * 60 * 1000);
  return { start, end: today.end, label: `Last ${days} Days`, dateKey: today.dateKey };
}

export interface ExecutiveMetricCard {
  key: string;
  label: string;
  count: number;
  drillDownHref: string;
  category: "crm" | "planning" | "quality" | "dispatch";
  currencyBreakdown?: CurrencyTotal[];
}

export const METRIC_DRILLDOWN_ROUTES = {
  todayEnquiries: "/crm/enquiries",
  newLeads: "/crm/leads",
  pipelineValue: "/crm/pipeline",
  confirmedOrders: "/crm/orders",
  pendingQuotations: "/crm/quotations",
  productionPlanned: "/erp/planning",
  productionInProgress: "/erp/batches",
  batchCompletion: "/erp/batches",
  rmShortages: "/erp/planning",
  pmShortages: "/erp/planning",
  pendingQc: "/erp/procurement",
  pendingQaRelease: "/erp/quality",
  finishedGoodsBatches: "/erp/dispatch",
  pendingDispatch: "/erp/dispatch",
  completedDispatch: "/erp/dispatch",
} as const;
