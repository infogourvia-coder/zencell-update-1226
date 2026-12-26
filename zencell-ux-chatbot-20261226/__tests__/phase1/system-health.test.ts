jest.mock("server-only", () => ({}), { virtual: true });

jest.mock("@/lib/prisma", () => ({
  prismadb: {
    crm_SystemSettings: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
    $queryRaw: jest.fn(),
  },
}));

jest.mock("@/lib/authz", () => ({
  requireRole: jest.fn(),
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
}));

jest.mock("@/lib/audit-log", () => ({
  writeAuditLog: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

import { prismadb } from "@/lib/prisma";
import { requireRole, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { getSystemHealth } from "@/actions/admin/system/get-system-health";
import { updateBusinessTimezoneSetting } from "@/actions/admin/system/business-timezone";

const mockRequireRole = requireRole as jest.MockedFunction<typeof requireRole>;
const db = prismadb as any;

describe("Phase 1: Admin system health & business timezone settings", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("getSystemHealth rejects non-admin users", async () => {
    mockRequireRole.mockRejectedValueOnce(new AuthorizationError());
    const res = await getSystemHealth();
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/Forbidden/i);
  });

  test("getSystemHealth reports disconnected database truthfully", async () => {
    const errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      mockRequireRole.mockResolvedValueOnce({ id: "admin-1", role: "admin" } as any);
      db.$queryRaw.mockRejectedValueOnce(Object.assign(new Error("ECONNREFUSED"), { code: "P1001" }));

      const res = await getSystemHealth();
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.report.database.connected).toBe(false);
        expect(res.report.database.errorMessage).toMatch(/Cannot connect/i);
        expect(res.report.migrations.state).toBe("error");
      }
    } finally {
      errSpy.mockRestore();
    }
  });

  test("updateBusinessTimezoneSetting rejects invalid timezone", async () => {
    mockRequireRole.mockResolvedValueOnce({ id: "admin-1", role: "admin" } as any);
    const res = await updateBusinessTimezoneSetting({ timeZone: "Not/A_Zone" });
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/valid IANA timezone/i);
    expect(db.crm_SystemSettings.upsert).not.toHaveBeenCalled();
  });

  test("updateBusinessTimezoneSetting persists valid timezone and writes audit log", async () => {
    mockRequireRole.mockResolvedValueOnce({ id: "admin-1", role: "admin" } as any);
    db.crm_SystemSettings.findUnique.mockResolvedValueOnce(null);
    db.crm_SystemSettings.upsert.mockResolvedValueOnce({
      key: "business_timezone",
      value: "Asia/Kolkata",
    });

    const res = await updateBusinessTimezoneSetting({ timeZone: "Asia/Kolkata" });
    expect(res).toEqual({ ok: true, timeZone: "Asia/Kolkata" });
    expect(db.crm_SystemSettings.upsert).toHaveBeenCalledWith({
      where: { key: "business_timezone" },
      create: { key: "business_timezone", value: "Asia/Kolkata" },
      update: { value: "Asia/Kolkata" },
    });
    expect(writeAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        entityType: "system_setting",
        action: "created",
        userId: "admin-1",
      })
    );
  });
});
