jest.mock("server-only", () => ({}), { virtual: true });

jest.mock("@/lib/prisma", () => ({
  prismadb: {
    crm_SystemSettings: { findUnique: jest.fn() },
    crm_OrderTasks: { findMany: jest.fn(), count: jest.fn() },
    crm_Orders: { count: jest.fn() },
    crm_Enquiries: { count: jest.fn() },
    crm_IncomingPurchaseOrders: { count: jest.fn() },
    $queryRaw: jest.fn(),
  },
}));

jest.mock("@/lib/authz", () => ({
  requireAuthenticated: jest.fn(),
}));

import { prismadb } from "@/lib/prisma";
import { requireAuthenticated } from "@/lib/authz";
import {
  getManagementOverview,
  getMyTodayTasksCount,
} from "@/actions/dashboard/get-management-overview";

const mockAuth = requireAuthenticated as jest.MockedFunction<typeof requireAuthenticated>;
const db = prismadb as any;

describe("Phase 1: Truthful management overview states & DB aggregates", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuth.mockResolvedValue({ id: "admin-1", role: "admin" } as any);
    db.crm_SystemSettings.findUnique.mockResolvedValue({ value: "Asia/Kolkata" });
  });

  test("empty database returns state=ok, migrationRequired=false, and real zeros", async () => {
    db.crm_OrderTasks.findMany.mockResolvedValue([]);
    db.crm_OrderTasks.count.mockResolvedValue(0);
    db.crm_Orders.count.mockResolvedValue(0);
    db.crm_Enquiries.count.mockResolvedValue(0);
    db.crm_IncomingPurchaseOrders.count.mockResolvedValue(0);
    db.$queryRaw
      .mockResolvedValueOnce([{ avg_hours: null }])
      .mockResolvedValueOnce([{ dispatched_with_date: BigInt(0), on_time_dispatched: BigInt(0) }])
      .mockResolvedValueOnce([{ total_accounts: BigInt(0), repeat_accounts: BigInt(0) }])
      .mockResolvedValueOnce([]);

    const res = await getManagementOverview();
    expect(res.state).toBe("ok");
    expect(res.migrationRequired).toBe(false);
    expect(res.errorMessage).toBeNull();
    expect(res.timezone).toBe("Asia/Kolkata");
    expect(res.today.overdueTasksCount).toBe(0);
    expect(res.today.todayEnquiriesCount).toBe(0);
    expect(res.metrics.avgEnquiryResponseHours).toBeNull();
    expect(res.metrics.enquiryConversionPct).toBe(0);

    // Ensure fixed Prisma enums/relations are used
    expect(db.crm_Orders.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            { status: "QC_HOLD" },
            { order_tasks: { some: { status: "BLOCKED" } } },
          ],
        }),
      })
    );
    expect(db.crm_OrderTasks.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: { not: "DONE" } }),
      })
    );
  });

  test("P2021 missing table returns state=migrationRequired", async () => {
    db.crm_OrderTasks.count.mockRejectedValue(Object.assign(new Error("Missing table"), { code: "P2021" }));
    db.crm_OrderTasks.findMany.mockResolvedValue([]);
    db.crm_Orders.count.mockResolvedValue(0);
    db.crm_Enquiries.count.mockResolvedValue(0);
    db.crm_IncomingPurchaseOrders.count.mockResolvedValue(0);
    db.$queryRaw.mockResolvedValue([]);

    const res = await getManagementOverview();
    expect(res.state).toBe("migrationRequired");
    expect(res.migrationRequired).toBe(true);
    expect(res.errorMessage).toBeNull();
  });

  test("stopped database (P1001) returns state=error and NOT migrationRequired", async () => {
    const errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      db.crm_SystemSettings.findUnique.mockRejectedValue(
        Object.assign(new Error("Can't reach database server"), { code: "P1001" })
      );

      const res = await getManagementOverview();
      expect(res.state).toBe("error");
      expect(res.migrationRequired).toBe(false);
      expect(res.errorMessage).toMatch(/Cannot connect to the database/i);
      expect(errSpy).toHaveBeenCalled();
    } finally {
      errSpy.mockRestore();
    }
  });

  test("getMyTodayTasksCount uses assigned_to and reports DB errors truthfully", async () => {
    mockAuth.mockResolvedValue({ id: "staff-1", role: "user" } as any);
    db.crm_OrderTasks.count.mockResolvedValueOnce(3);

    const ok = await getMyTodayTasksCount();
    expect(ok).toEqual({ state: "ok", count: 3, errorMessage: null });
    expect(db.crm_OrderTasks.count).toHaveBeenCalledWith({
      where: { assigned_to: "staff-1", status: { not: "DONE" } },
    });

    const errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      db.crm_OrderTasks.count.mockRejectedValueOnce(
        Object.assign(new Error("Connection refused"), { code: "ECONNREFUSED" })
      );
      const errRes = await getMyTodayTasksCount();
      expect(errRes.state).toBe("error");
      expect(errRes.count).toBeNull();
      expect(errRes.errorMessage).toMatch(/Cannot connect to the database/i);
    } finally {
      errSpy.mockRestore();
    }
  });
});
