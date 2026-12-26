jest.mock("server-only", () => ({}), { virtual: true });

const mockRequireRole = jest.fn();
const mockRequireAuthenticated = jest.fn();
const mockFindMany = jest.fn();
const mockFindFirst = jest.fn();
const mockFindUnique = jest.fn();
const mockCreate = jest.fn();
const mockUpdate = jest.fn();
const mockSessionDeleteMany = jest.fn();
const mockParseSpreadsheetFile = jest.fn();

jest.mock("@/lib/prisma", () => ({
  prismadb: {
    users: {
      findMany: (...args: any[]) => mockFindMany(...args),
      findFirst: (...args: any[]) => mockFindFirst(...args),
      findUnique: (...args: any[]) => mockFindUnique(...args),
      create: (...args: any[]) => mockCreate(...args),
      update: (...args: any[]) => mockUpdate(...args),
    },
    session: {
      deleteMany: (...args: any[]) => mockSessionDeleteMany(...args),
    },
  },
}));

jest.mock("@/lib/authz", () => ({
  requireRole: (...args: any[]) => mockRequireRole(...args),
  requireAuthenticated: (...args: any[]) => mockRequireAuthenticated(...args),
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
}));

jest.mock("@/lib/spreadsheet/parse", () => ({
  parseSpreadsheetFile: (...args: any[]) => mockParseSpreadsheetFile(...args),
}));

jest.mock("@/lib/audit-log", () => ({
  writeAuditLog: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

import {
  canViewWhatsAppNumber,
  normalizeWhatsAppNumber,
  parseDepartment,
} from "@/lib/staff";
import { updateStaffDetails } from "@/actions/admin/users/update-staff";
import { importStaffFromSpreadsheet } from "@/actions/admin/users/import-staff";
import { getStaffDirectory } from "@/actions/staff/get-staff-directory";

describe("Phase 6: staff helpers", () => {
  test("normalizeWhatsAppNumber handles Indian formats and rejects invalid values", () => {
    expect(normalizeWhatsAppNumber("9876543210")).toEqual({ ok: true, value: "+919876543210" });
    expect(normalizeWhatsAppNumber("098765-43210")).toEqual({ ok: true, value: "+919876543210" });
    expect(normalizeWhatsAppNumber("+91 98765 43210")).toEqual({ ok: true, value: "+919876543210" });
    expect(normalizeWhatsAppNumber("919876543210")).toEqual({ ok: true, value: "+919876543210" });
    expect(normalizeWhatsAppNumber("+971501234567")).toEqual({ ok: true, value: "+971501234567" });
    expect(normalizeWhatsAppNumber("")).toEqual({ ok: true, value: null });
    expect(normalizeWhatsAppNumber("12345").ok).toBe(false);
    expect(normalizeWhatsAppNumber("abc").ok).toBe(false);
  });

  test("parseDepartment accepts codes and friendly aliases", () => {
    expect(parseDepartment("rm")).toBe("RM");
    expect(parseDepartment("Raw Material")).toBe("RM");
    expect(parseDepartment("Packaging")).toBe("PM");
    expect(parseDepartment("Quality Control")).toBe("QC");
    expect(parseDepartment("QUALITY ASSURANCE")).toBe("QA");
    expect(parseDepartment("unknown")).toBeNull();
  });

  test("canViewWhatsAppNumber restricts regular users to self only", () => {
    expect(canViewWhatsAppNumber("admin", "u1", "u2")).toBe(true);
    expect(canViewWhatsAppNumber("manager", "u1", "u2")).toBe(true);
    expect(canViewWhatsAppNumber("user", "u1", "u1")).toBe(true);
    expect(canViewWhatsAppNumber("user", "u1", "u2")).toBe(false);
  });
});

describe("Phase 6: updateStaffDetails & privacy", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRequireRole.mockResolvedValue({ id: "00000000-0000-4000-8000-000000000001", role: "admin" });
    mockFindUnique.mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000002",
      whatsapp_consent: false,
      whatsapp_consent_at: null,
      active: true,
      userStatus: "ACTIVE",
    });
    mockFindFirst.mockResolvedValue(null);
    mockUpdate.mockResolvedValue({ id: "00000000-0000-4000-8000-000000000002" });
    mockSessionDeleteMany.mockResolvedValue({ count: 1 });
  });

  test("rejects duplicate WhatsApp number across staff", async () => {
    mockFindFirst.mockResolvedValueOnce({
      id: "00000000-0000-4000-8000-000000000009",
      name: "Other Staff",
      email: "other@example.com",
    });

    const res = await updateStaffDetails({
      userId: "00000000-0000-4000-8000-000000000002",
      whatsapp_number: "9876543210",
    });
    expect(res.error).toContain("+919876543210");
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  test("rejects self reports_to", async () => {
    const id = "00000000-0000-4000-8000-000000000002";
    const res = await updateStaffDetails({ userId: id, reports_to: id });
    expect(res.error).toContain("themselves");
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  test("deactivating staff syncs userStatus and revokes sessions", async () => {
    await updateStaffDetails({
      userId: "00000000-0000-4000-8000-000000000002",
      active: false,
      whatsapp_consent: true,
    });
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          active: false,
          userStatus: "INACTIVE",
          whatsapp_consent: true,
          whatsapp_consent_at: expect.any(Date),
        }),
      })
    );
    expect(mockSessionDeleteMany).toHaveBeenCalledWith({
      where: { userId: "00000000-0000-4000-8000-000000000002" },
    });
  });

  test("getStaffDirectory hides other staff WhatsApp numbers from regular users", async () => {
    mockRequireAuthenticated.mockResolvedValue({ id: "u1", role: "user" });
    mockFindMany.mockResolvedValue([
      {
        id: "u1",
        name: "Me",
        email: "me@example.com",
        role: "user",
        department: "RM",
        designation: "Exec",
        reports_to: null,
        active: true,
        userStatus: "ACTIVE",
        whatsapp_number: "+919876543210",
        whatsapp_consent: true,
      },
      {
        id: "u2",
        name: "Peer",
        email: "peer@example.com",
        role: "user",
        department: "QC",
        designation: "Analyst",
        reports_to: null,
        active: true,
        userStatus: "ACTIVE",
        whatsapp_number: "+919876543211",
        whatsapp_consent: true,
      },
    ]);

    const list = await getStaffDirectory();
    expect(list.find((u) => u.id === "u1")?.whatsapp_number).toBe("+919876543210");
    expect(list.find((u) => u.id === "u2")?.whatsapp_number).toBeNull();
  });
});

describe("Phase 6: importStaffFromSpreadsheet", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRequireRole.mockResolvedValue({ id: "a1", role: "admin" });
    mockFindMany.mockResolvedValue([
      {
        id: "existing-1",
        email: "existing@example.com",
        whatsapp_number: "+919876543200",
        whatsapp_consent: false,
      },
    ]);
    mockCreate.mockResolvedValue({ id: "new-1" });
    mockUpdate.mockResolvedValue({ id: "existing-1" });
  });

  test("normalizes numbers, detects duplicates, creates new users and updates existing", async () => {
    mockParseSpreadsheetFile.mockResolvedValue([
      {
        name: "Alice",
        email: "alice@example.com",
        whatsapp_number: "9876543210",
        department: "QC",
        designation: "Officer",
        whatsapp_consent: "yes",
      },
      {
        name: "Dup Phone",
        email: "dup@example.com",
        whatsapp_number: "+919876543210",
        department: "QA",
      },
      {
        name: "Existing Updated",
        email: "existing@example.com",
        department: "PRODUCTION",
      },
    ]);

    const fd = new FormData();
    fd.append("file", new File(["dummy"], "staff.xlsx"));
    const res = await importStaffFromSpreadsheet(fd);

    expect(res.created).toBe(1);
    expect(res.updated).toBe(1);
    expect(res.skipped).toBe(1);
    expect(res.errors[0]).toContain("duplicate number");
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: "alice@example.com",
          whatsapp_number: "+919876543210",
          department: "QC",
          whatsapp_consent: true,
        }),
      })
    );
  });
});
