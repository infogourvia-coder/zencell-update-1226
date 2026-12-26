jest.mock("@/lib/prisma", () => ({
  prismadb: {
    web_Approvals: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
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
import { requireRole } from "@/lib/authz";
import { normalizeApprovalCategory, validateApprovalImportRows } from "@/lib/approvals";
import { getPublishedApprovals, upsertApproval } from "@/actions/cms/approvals";

const mockRequireRole = requireRole as jest.MockedFunction<typeof requireRole>;
const mockApprovals = (prismadb as any).web_Approvals;

describe("Phase 4 redesign: Approval List by category", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("normalizeApprovalCategory maps plurals and custom categories", () => {
    expect(normalizeApprovalCategory("Tablets")).toBe("tablet");
    expect(normalizeApprovalCategory("Capsules")).toBe("capsule");
    expect(normalizeApprovalCategory("Creams")).toBe("ointment");
    expect(normalizeApprovalCategory("Vet")).toBe("veterinary");
    expect(normalizeApprovalCategory("Dry Syrups")).toBe("dry-syrups");
  });

  test("validateApprovalImportRows reports row-level errors and keeps valid rows", () => {
    const { valid, errors } = validateApprovalImportRows([
      { category: "Tablets", composition: "Sample Comp A", strength: "500mg" },
      { category: "", composition: "Missing Category" },
      { category: "capsule", composition: "" },
    ]);
    expect(valid).toHaveLength(1);
    expect(valid[0].category).toBe("tablet");
    expect(errors).toHaveLength(2);
    expect(errors[0].rowNumber).toBe(3);
    expect(errors[1].rowNumber).toBe(4);
  });

  test("getPublishedApprovals filters strictly to PUBLISHED and owner_verified", async () => {
    mockApprovals.findMany.mockResolvedValue([]);
    await getPublishedApprovals({ category: "Tablets" });
    expect(mockApprovals.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          publish_status: "PUBLISHED",
          owner_verified: true,
          category: "tablet",
        }),
      })
    );
  });

  test("upsertApproval blocks managers from publishing or verifying entries", async () => {
    mockRequireRole.mockResolvedValue({ id: "mgr-1", role: "manager" });
    mockApprovals.create.mockImplementation(async ({ data }: any) => ({ id: "a-1", ...data }));

    await upsertApproval({
      category: "tablet",
      composition: "Test Comp",
      publish_status: "PUBLISHED",
      owner_verified: true,
    });

    expect(mockApprovals.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          publish_status: "DRAFT",
          owner_verified: false,
        }),
      })
    );
  });
});
