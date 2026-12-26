jest.mock("@/lib/prisma", () => ({
  prismadb: {
    crm_SystemSettings: { findUnique: jest.fn() },
    crm_Territories: {
      findMany: jest.fn(),
      upsert: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    web_SiteSettings: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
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
import { AuthorizationError, requireRole } from "@/lib/authz";
import { getDefaultCurrency } from "@/lib/currency";
import { listTerritories, upsertTerritory, deleteTerritory } from "@/actions/crm/territories/territories";
import { upsertSiteSettings } from "@/actions/cms/site-settings";

const mockRequireRole = requireRole as jest.MockedFunction<typeof requireRole>;
const mockSettings = prismadb.crm_SystemSettings as unknown as Record<string, jest.Mock>;

describe("Phase 5: CRM completion & unified admin settings", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("getDefaultCurrency defaults to INR when not configured", async () => {
    mockSettings.findUnique.mockResolvedValue(null);
    await expect(getDefaultCurrency()).resolves.toBe("INR");
  });

  test("getDefaultCurrency returns configured value when present", async () => {
    mockSettings.findUnique.mockResolvedValue({ value: "USD" });
    await expect(getDefaultCurrency()).resolves.toBe("USD");
  });

  test("territory admin actions reject non-admin users", async () => {
    mockRequireRole.mockRejectedValue(new AuthorizationError("Forbidden"));
    expect(await listTerritories()).toEqual({ error: "Forbidden", data: [] });
    expect(await upsertTerritory({ state: "Gujarat", status: "AVAILABLE" })).toEqual({ error: "Forbidden" });
    expect(await deleteTerritory("00000000-0000-0000-0000-000000000001")).toEqual({ error: "Forbidden" });
    expect(mockRequireRole).toHaveBeenCalledWith(["admin"]);
  });

  test("upsertSiteSettings requires admin role (not manager)", async () => {
    mockRequireRole.mockRejectedValue(new AuthorizationError("Forbidden"));
    expect(await upsertSiteSettings({ brand_name: "Test" })).toEqual({ error: "Forbidden" });
    expect(mockRequireRole).toHaveBeenCalledWith(["admin"]);
  });
});
