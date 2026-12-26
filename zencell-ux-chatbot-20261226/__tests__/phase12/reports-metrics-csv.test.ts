jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("@/lib/auth-server", () => ({ getSession: jest.fn() }));
jest.mock("@/lib/business-time-server", () => ({
  getBusinessTimezone: jest.fn().mockResolvedValue("Asia/Kolkata"),
}));

const mockRequirePermission = jest.fn();
jest.mock("@/lib/authz", () => ({
  requirePermission: (...args: unknown[]) => mockRequirePermission(...args),
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
}));

const mockPrisma = {
  crm_Enquiries: { count: jest.fn().mockResolvedValue(4) },
  crm_Leads: { count: jest.fn().mockResolvedValue(3) },
  crm_Opportunities: {
    findMany: jest.fn().mockResolvedValue([
      { expected_revenue: "1000.00", currency: "INR" },
      { expected_revenue: "500.00", currency: "INR" },
      { expected_revenue: "200.00", currency: "USD" },
    ]),
  },
  crm_Orders: { count: jest.fn().mockResolvedValue(6) },
  crm_Quotations: { count: jest.fn().mockResolvedValue(2) },
  erp_ProductionPlans: { count: jest.fn().mockResolvedValue(5) },
  crm_ManufacturingBatches: {
    count: jest.fn().mockResolvedValue(1),
    findMany: jest.fn().mockResolvedValue([
      { id: "b1", fgLedgerEntries: [{ qtyDelta: "50", allocatedDelta: "0" }] },
      { id: "b2", fgLedgerEntries: [{ qtyDelta: "0", allocatedDelta: "0" }] },
    ]),
  },
  erp_MaterialLots: {
    count: jest.fn().mockResolvedValue(2),
    findMany: jest.fn().mockResolvedValue([]),
  },
  erp_QcInspections: { count: jest.fn().mockResolvedValue(1) },
  crm_Dispatches: { count: jest.fn().mockResolvedValue(3) },
  erp_PlanRequirements: {
    findMany: jest.fn().mockResolvedValue([
      { materialId: "rm1", kind: "RM", requiredQty: "100", reservedQty: "0" },
      { materialId: "pm1", kind: "PM", requiredQty: "50", reservedQty: "0" },
    ]),
  },
};

jest.mock("@/lib/prisma", () => ({ prismadb: mockPrisma }));

import { generateCSV } from "@/actions/reports/export-csv";
import {
  groupCurrencyTotals,
  METRIC_DRILLDOWN_ROUTES,
  resolveBusinessDateRange,
} from "@/lib/reports/executive-metrics";
import { getExecutiveOperationsReport } from "@/actions/reports/executive-dashboard";

describe("Phase 12: Dashboards, Multi-Currency Reports & Safe CSV Export", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRequirePermission.mockResolvedValue({ id: "u1", role: "admin", department: "ACCOUNTS", active: true });
  });

  test("generateCSV neutralizes formula injection in headers and rows", () => {
    const csv = generateCSV(
      [
        { name: "=CMD|' /C calc'!A0", Number: 10 },
        { name: "+SUM(A1:A2)", Number: 20 },
      ],
      ["=Header", "Count"]
    );
    expect(csv).toContain("'=Header,Count");
    expect(csv).toContain("'=CMD|' /C calc'!A0,10");
    expect(csv).toContain("'+SUM(A1:A2),20");
  });

  test("groupCurrencyTotals keeps INR and USD strictly separated", () => {
    const totals = groupCurrencyTotals([
      { currency: "INR", amount: "1000.25" },
      { currency: "usd", amount: "50.50" },
      { currency: "INR", amount: "200.75" },
    ]);
    expect(totals).toEqual([
      { currency: "INR", total: "1201.00" },
      { currency: "USD", total: "50.50" },
    ]);
  });

  test("resolveBusinessDateRange respects Asia/Kolkata midnight boundary", () => {
    // 2026-12-22T19:00:00Z = 2026-12-23 00:30 IST
    const range = resolveBusinessDateRange("Asia/Kolkata", "today", new Date("2026-12-22T19:00:00.000Z"));
    expect(range.dateKey).toBe("2026-12-23");
    expect(range.start?.toISOString()).toBe("2026-12-22T18:30:00.000Z");
    expect(range.end?.toISOString()).toBe("2026-12-23T18:30:00.000Z");
  });

  test("each executive metric count and drill-down route matches underlying queries", async () => {
    const res = await getExecutiveOperationsReport("today");
    expect(res.state).toBe("ok");
    if (res.state !== "ok") return;

    const byKey = new Map(res.data.metrics.map((m) => [m.key, m]));
    expect(byKey.get("todayEnquiries")?.count).toBe(4);
    expect(byKey.get("todayEnquiries")?.drillDownHref).toBe(METRIC_DRILLDOWN_ROUTES.todayEnquiries);
    expect(byKey.get("newLeads")?.count).toBe(3);
    expect(byKey.get("pipelineValue")?.count).toBe(3);
    expect(byKey.get("pipelineValue")?.currencyBreakdown).toEqual([
      { currency: "INR", total: "1500.00" },
      { currency: "USD", total: "200.00" },
    ]);
    expect(byKey.get("rmShortages")?.count).toBe(1);
    expect(byKey.get("pmShortages")?.count).toBe(1);
    expect(byKey.get("pendingQc")?.count).toBe(3); // 2 lots + 1 inspection
    expect(byKey.get("finishedGoodsBatches")?.count).toBe(1);
  });
});
