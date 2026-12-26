jest.mock("server-only", () => ({}), { virtual: true });

jest.mock("@/lib/prisma", () => ({
  prismadb: {
    crm_SystemSettings: { findUnique: jest.fn() },
    crm_NumberSeries: { findMany: jest.fn(), findUnique: jest.fn(), upsert: jest.fn() },
    crm_ConfigOptions: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
    crm_Orders: { findUnique: jest.fn(), update: jest.fn() },
    crm_OrderTasks: { findUnique: jest.fn(), updateMany: jest.fn() },
    crm_OrderWorkflowRules: { findMany: jest.fn().mockResolvedValue([]) },
    crm_Dispatches: { create: jest.fn() },
    users: { findUnique: jest.fn() },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(async (fn: any) => fn((prismadb as any))),
  },
}));

jest.mock("@/lib/auth-server", () => ({
  getSession: jest.fn(),
}));

jest.mock("@/lib/audit-log", () => ({
  writeAuditLog: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

import { prismadb } from "@/lib/prisma";
import { getSession } from "@/lib/auth-server";
import { canUserPerform, requirePermission } from "@/lib/authz/permissions";
import { AuthorizationError } from "@/lib/authz/errors";
import { formatSeriesNumber } from "@/lib/number-series-pure";
import { nextSeriesNumber } from "@/lib/number-series";
import {
  putOrderOnQcHold,
  releaseOrderFromQa,
  createDispatchForOrder,
} from "@/actions/crm/orders/qa-and-dispatch";
import { updateNumberSeries } from "@/actions/admin/config/number-series";
import { deleteConfigOption, upsertConfigOption } from "@/actions/admin/config/config-options";

const mockGetSession = getSession as jest.MockedFunction<typeof getSession>;
const db = prismadb as any;

describe("Phase 3: Permission matrix & strict QC/QA enforcement", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("only QC department can approve QC; only QA department can approve QA (no admin/manager bypass)", () => {
    expect(canUserPerform({ role: "admin", department: null }, "qa", "approve")).toBe(false);
    expect(canUserPerform({ role: "manager", department: "SALES" }, "qa", "approve")).toBe(false);
    expect(canUserPerform({ role: "admin", department: null }, "qc", "approve")).toBe(false);
    expect(canUserPerform({ role: "user", department: "QC" }, "qc", "approve")).toBe(true);
    expect(canUserPerform({ role: "user", department: "QC" }, "qa", "approve")).toBe(false);
    expect(canUserPerform({ role: "user", department: "QA" }, "qa", "approve")).toBe(true);
    expect(canUserPerform({ role: "user", department: "QA", active: false }, "qa", "approve")).toBe(false);
    expect(canUserPerform({ role: "user", department: "DISPATCH" }, "dispatch", "create")).toBe(true);
    expect(canUserPerform({ role: "user", department: "SALES" }, "dispatch", "create")).toBe(false);
  });

  test("requirePermission throws AuthorizationError for unauthorized department", async () => {
    mockGetSession.mockResolvedValueOnce({ user: { id: "u-sales" } } as any);
    db.users.findUnique.mockResolvedValueOnce({
      id: "u-sales",
      role: "manager",
      department: "SALES",
      active: true,
    });
    await expect(requirePermission("qa", "approve")).rejects.toBeInstanceOf(AuthorizationError);
  });

  test("putOrderOnQcHold rejects SALES user", async () => {
    mockGetSession.mockResolvedValueOnce({ user: { id: "u-sales" } } as any);
    db.users.findUnique
      .mockResolvedValueOnce({ id: "u-sales", role: "user" })
      .mockResolvedValueOnce({ role: "user", department: "SALES", active: true });

    const res = await putOrderOnQcHold({ orderId: "ord-1", reason: "unauthorized" });
    expect(res.error).toMatch(/QC or QA/i);
    expect(db.crm_Orders.update).not.toHaveBeenCalled();
  });

  test("releaseOrderFromQa rejects admin without QA department", async () => {
    mockGetSession.mockResolvedValueOnce({ user: { id: "u-admin" } } as any);
    db.users.findUnique
      .mockResolvedValueOnce({ id: "u-admin", role: "admin" })
      .mockResolvedValueOnce({ role: "admin", department: null, active: true });

    const res = await releaseOrderFromQa({ orderId: "ord-1", note: "admin bypass attempt" });
    expect(res.error).toMatch(/QA department/i);
    expect(db.crm_Orders.update).not.toHaveBeenCalled();
  });

  test("createDispatchForOrder rejects SALES user", async () => {
    mockGetSession.mockResolvedValueOnce({ user: { id: "u-sales" } } as any);
    db.users.findUnique
      .mockResolvedValueOnce({ id: "u-sales", role: "user" })
      .mockResolvedValueOnce({ role: "user", department: "SALES", active: true });

    const res = await createDispatchForOrder({ orderId: "ord-1" });
    expect(res.error).toBe("Forbidden");
    expect(db.crm_Dispatches.create).not.toHaveBeenCalled();
  });

  test("admin config actions reject non-admin users", async () => {
    mockGetSession.mockResolvedValue({ user: { id: "u-mgr" } } as any);
    db.users.findUnique.mockResolvedValue({ id: "u-mgr", role: "manager" });

    const sRes = await updateNumberSeries({
      key: "QUOTATION",
      prefix: "QT",
      resetPolicy: "YEARLY",
      padding: 4,
      isActive: true,
    });
    expect(sRes.ok).toBe(false);
    if (!sRes.ok) expect(sRes.error).toBe("Forbidden");

    const oRes = await upsertConfigOption({
      category: "dosage_form",
      code: "TAB",
      label: "Tablet",
      sortOrder: 0,
      isDefault: false,
      isActive: true,
    });
    expect(oRes.ok).toBe(false);
    if (!oRes.ok) expect(oRes.error).toBe("Forbidden");
  });
});

describe("Phase 3: Number series & configurable options", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("formatSeriesNumber formats YEARLY and NONE policies with padding", () => {
    expect(
      formatSeriesNumber({ prefix: "QT", seq: 7, padding: 4, year: 2026, resetPolicy: "YEARLY" })
    ).toBe("QT-2026-0007");
    expect(
      formatSeriesNumber({ prefix: "BTH", seq: 42, padding: 5, year: 2026, resetPolicy: "NONE" })
    ).toBe("BTH-00042");
  });

  test("nextSeriesNumber executes atomic upsert query using business timezone year", async () => {
    db.$queryRaw.mockResolvedValueOnce([
      { prefix: "SO", resetPolicy: "YEARLY", currentYear: 2026, lastNumber: 12, padding: 4 },
    ]);

    const num = await nextSeriesNumber("SALES_ORDER", {
      timeZone: "Asia/Kolkata",
      now: new Date("2026-12-22T19:00:00.000Z"), // 2026-12-23 00:30 IST
    });
    expect(num).toBe("SO-2026-0012");
    expect(db.$queryRaw).toHaveBeenCalledTimes(1);
  });

  test("deleteConfigOption blocks deleting in-use and system options", async () => {
    mockGetSession.mockResolvedValue({ user: { id: "u-admin" } } as any);
    db.users.findUnique.mockResolvedValue({ id: "u-admin", role: "admin" });

    db.crm_ConfigOptions.findUnique.mockResolvedValueOnce({
      id: "opt-1",
      code: "TAB",
      isSystem: false,
    });
    const inUseRes = await deleteConfigOption("opt-1", 3);
    expect(inUseRes.ok).toBe(false);
    if (!inUseRes.ok) expect(inUseRes.error).toMatch(/Deactivate/i);
    expect(db.crm_ConfigOptions.delete).not.toHaveBeenCalled();

    db.crm_ConfigOptions.findUnique.mockResolvedValueOnce({
      id: "opt-2",
      code: "SYS",
      isSystem: true,
    });
    const sysRes = await deleteConfigOption("opt-2", 0);
    expect(sysRes.ok).toBe(false);
    if (!sysRes.ok) expect(sysRes.error).toMatch(/System options/i);
    expect(db.crm_ConfigOptions.delete).not.toHaveBeenCalled();
  });
});
