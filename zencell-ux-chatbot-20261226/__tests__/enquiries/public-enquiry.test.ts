jest.mock("server-only", () => ({}), { virtual: true });
import {
  makeRefId,
  normalizeEmail,
  normalizeMobile,
  DEFAULT_ENQUIRY_STAGES,
} from "@/lib/enquiries";

jest.mock("@/lib/prisma", () => ({
  prismadb: {
    crm_Enquiries: { findUnique: jest.fn() },
    crm_EnquiryStages: { count: jest.fn(), createMany: jest.fn(), findFirst: jest.fn() },
    crm_Contacts: { findMany: jest.fn() },
    crm_Leads: { findMany: jest.fn() },
    crm_Accounts: { findMany: jest.fn() },
    crm_Territories: { findMany: jest.fn() },
  },
}));
jest.mock("@/lib/authz", () => ({
  requireRole: jest.fn(),
  requireAuthenticated: jest.fn(),
  AuthenticationError: class extends Error {},
  AuthorizationError: class extends Error {},
}));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));

import { prismadb } from "@/lib/prisma";
import {
  generateUniqueRefId,
  getDefaultStageName,
  findDuplicates,
} from "@/lib/enquiries/server";
import { checkTerritoryAvailability } from "@/actions/crm/territories/territories";

describe("enquiry helpers", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("makeRefId uses ZH-YYYY-NNNNN format", () => {
    const ref = makeRefId();
    expect(ref).toMatch(/^ZH-\d{4}-\d{5}$/);
  });

  test("generateUniqueRefId retries on collision and returns unique ref", async () => {
    (prismadb.crm_Enquiries.findUnique as jest.Mock)
      .mockResolvedValueOnce({ id: "exists" })
      .mockResolvedValueOnce(null);
    const ref = await generateUniqueRefId();
    expect(ref).toMatch(/^ZH-\d{4}-\d{5}$/);
    expect(prismadb.crm_Enquiries.findUnique).toHaveBeenCalledTimes(2);
  });

  test("getDefaultStageName seeds defaults and returns first stage", async () => {
    (prismadb.crm_EnquiryStages.count as jest.Mock).mockResolvedValue(0);
    (prismadb.crm_EnquiryStages.createMany as jest.Mock).mockResolvedValue({ count: 7 });
    (prismadb.crm_EnquiryStages.findFirst as jest.Mock).mockResolvedValue({ name: "New" });

    const name = await getDefaultStageName("PCD_FRANCHISE");
    expect(name).toBe("New");
    expect(prismadb.crm_EnquiryStages.createMany).toHaveBeenCalledWith({
      data: DEFAULT_ENQUIRY_STAGES.PCD_FRANCHISE.map((s, idx) => ({
        type: "PCD_FRANCHISE",
        name: s,
        order: idx,
        is_default: idx === 0,
        is_active: true,
      })),
      skipDuplicates: true,
    });
  });

  test("normalizeEmail/mobile normalize for duplicate matching", () => {
    expect(normalizeEmail("  Foo@Example.COM ")).toBe("foo@example.com");
    expect(normalizeEmail("   ")).toBeNull();
    expect(normalizeMobile("+91 98765-43210")).toBe("9876543210");
    expect(normalizeMobile("09876543210")).toBe("9876543210");
    expect(normalizeMobile("")).toBeNull();
  });

  test("findDuplicates uses normalized values and returns matches", async () => {
    (prismadb.crm_Contacts.findMany as jest.Mock).mockResolvedValue([
      { id: "c1", first_name: "A", last_name: "B", email: "foo@example.com", mobile_phone: "9876543210" },
    ]);
    (prismadb.crm_Leads.findMany as jest.Mock).mockResolvedValue([]);
    (prismadb.crm_Accounts.findMany as jest.Mock).mockResolvedValue([]);

    const matches = await findDuplicates({ email: "FOO@EXAMPLE.COM", mobile: "+91 98765 43210" });
    expect(prismadb.crm_Contacts.findMany).toHaveBeenCalled();
    const contactWhere = (prismadb.crm_Contacts.findMany as jest.Mock).mock.calls[0][0].where;
    expect(JSON.stringify(contactWhere)).toContain("foo@example.com");
    expect(JSON.stringify(contactWhere)).toContain("9876543210");
    expect(matches).toEqual([
      { kind: "contact", id: "c1", label: "A B", email: "foo@example.com", mobile: "9876543210" },
    ]);
  });
});

describe("territory public response", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("does not leak partner name and returns public-safe status", async () => {
    (prismadb.crm_Territories.findMany as jest.Mock).mockResolvedValue([
      { status: "ALLOTTED" },
    ]);

    const result = await checkTerritoryAvailability({ state: "Maharashtra", district: "Pune" });

    expect(result).toEqual({
      ok: true,
      availability: "Please contact us",
      message: "This area may not be open. Please contact us to discuss options.",
    });
    // ensure we only selected status (no partner_name)
    expect(prismadb.crm_Territories.findMany).toHaveBeenCalledWith({
      where: {
        state: { equals: "Maharashtra", mode: "insensitive" },
        district: { equals: "Pune", mode: "insensitive" },
      },
      select: { status: true },
      take: 10,
    });
    expect(JSON.stringify(result)).not.toContain("partner");
  });
});
