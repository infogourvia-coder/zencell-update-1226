jest.mock("server-only", () => ({}), { virtual: true });

const mockEnquiryCreate = jest.fn();
const mockNoteCreate = jest.fn();
const mockTaskCreate = jest.fn();
const mockAuditLog = jest.fn();
const mockInngestSend = jest.fn();
const mockSendEmails = jest.fn();
const mockRevalidatePath = jest.fn();
const mockSettingsFindUnique = jest.fn();
const mockUsersFindMany = jest.fn();
const mockEnquiryGroupBy = jest.fn();

jest.mock("@/lib/prisma", () => ({
  prismadb: {
    crm_Enquiries: {
      create: (...args: any[]) => mockEnquiryCreate(...args),
      findUnique: jest.fn().mockResolvedValue(null),
      groupBy: (...args: any[]) => mockEnquiryGroupBy(...args),
    },
    crm_EnquiryNotes: {
      create: (...args: any[]) => mockNoteCreate(...args),
    },
    crm_EnquiryStages: {
      count: jest.fn().mockResolvedValue(1),
      createMany: jest.fn().mockResolvedValue({ count: 0 }),
      findFirst: jest.fn().mockResolvedValue({ name: "New" }),
    },
    crm_EnquiryAssignmentRules: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    crm_Accounts_Tasks: {
      create: (...args: any[]) => mockTaskCreate(...args),
    },
    crm_Contacts: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    crm_Leads: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    crm_Accounts: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    users: {
      findMany: (...args: any[]) => mockUsersFindMany(...args),
    },
    web_SiteSettings: {
      findUnique: (...args: any[]) => mockSettingsFindUnique(...args),
    },
  },
}));

jest.mock("@/lib/audit-log", () => ({
  writeAuditLog: (...args: any[]) => mockAuditLog(...args),
}));

jest.mock("@/inngest/client", () => ({
  inngest: {
    send: (...args: any[]) => mockInngestSend(...args),
  },
}));

jest.mock("@/lib/enquiry-emails", () => ({
  sendEnquiryCreatedEmails: (...args: any[]) => mockSendEmails(...args),
}));

jest.mock("next/cache", () => ({
  revalidatePath: (...args: any[]) => mockRevalidatePath(...args),
}));

jest.mock("@/lib/enquiry-uploads", () => ({
  headObjectExists: jest.fn().mockResolvedValue(true),
  isValidEnquiryUploadKey: jest.fn().mockReturnValue(true),
}));

import { createPublicEnquiry } from "@/actions/crm/enquiries/create-enquiry";
import { verifyTurnstileIfEnabled } from "@/lib/turnstile";
import { POST as enquiryPost } from "@/app/api/public/enquiries/route";
import { resolveAssignment } from "@/lib/enquiries/server";
import { prismadb } from "@/lib/prisma";

describe("Phase 2: createPublicEnquiry", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUsersFindMany.mockResolvedValue([{ id: "u-admin", created_on: new Date() }]);
    mockEnquiryGroupBy.mockResolvedValue([]);
    mockEnquiryCreate.mockResolvedValue({
      id: "enq-1",
      ref_id: "ZH-2026-12345",
      tracking_token: "tok_abc1234567890",
      assigned_to: "u-admin",
    });
    mockTaskCreate.mockResolvedValue({ id: "t-1" });
    mockInngestSend.mockResolvedValue({ ids: ["evt-1"] });
    mockNoteCreate.mockResolvedValue({ id: "n-1" });
    mockAuditLog.mockResolvedValue(undefined);
    mockSendEmails.mockResolvedValue(undefined);
    mockSettingsFindUnique.mockResolvedValue(null);
  });

  test.each([
    [
      "contact (PCD)",
      { type: "PCD_FRANCHISE", source: "WEBSITE", name: "Asha Pharma", mobile: "9876543210", email: "" },
      "WEBSITE",
    ],
    [
      "PCD franchise page (LANDING_PAGE normalized to WEBSITE)",
      {
        type: "PCD_FRANCHISE",
        source: "LANDING_PAGE",
        name: "Rohan",
        firm_name: "Rohan Med",
        mobile: "+919876543210",
        state: "Maharashtra",
        district: "Pune",
      },
      "WEBSITE",
    ],
    [
      "third-party manufacturing page",
      {
        type: "BRAND_OWNER",
        source: "LANDING_PAGE",
        name: "Meera",
        company: "Meera Labs",
        mobile: "9876543211",
        own_brand: true,
        samples_needed: false,
      },
      "WEBSITE",
    ],
    [
      "export page",
      {
        type: "EXPORT",
        source: "LANDING_PAGE",
        name: "Ali",
        company: "Global Rx",
        mobile: "+971501234567",
        email: "ali@globalrx.example",
        country: "UAE",
        registration_dossier: true,
        importer_licence: true,
      },
      "WEBSITE",
    ],
    [
      "paid Google Ads landing page",
      {
        type: "PCD_FRANCHISE",
        source: "GOOGLE_ADS",
        name: "Kiran",
        mobile: "9876543212",
        gclid: "gclid-123",
      },
      "GOOGLE_ADS",
    ],
  ])("creates enquiry for %s", async (_label, payload, expectedSource) => {
    const res = await createPublicEnquiry(payload, {
      appUrl: "https://www.zencellhealthcare.com",
    });

    expect(res).toEqual({
      ok: true,
      refId: "ZH-2026-12345",
      trackingToken: "tok_abc1234567890",
      trackingUrl: "https://www.zencellhealthcare.com/track/tok_abc1234567890",
    });
    expect(mockEnquiryCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          source: expectedSource,
          type: payload.type,
        }),
      })
    );
  });

  test("returns field-level errors for invalid input", async () => {
    const res = await createPublicEnquiry({
      type: "PCD_FRANCHISE",
      source: "INVALID_SRC",
      name: "",
      email: "not-an-email",
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.fieldErrors?.name).toBeDefined();
      expect(res.fieldErrors?.email).toBeDefined();
      expect(res.fieldErrors?.source).toBeDefined();
      expect(res.error).toContain("name");
    }
    expect(mockEnquiryCreate).not.toHaveBeenCalled();
  });

  test("requires either mobile or email with field errors", async () => {
    const res = await createPublicEnquiry({
      type: "PCD_FRANCHISE",
      source: "WEBSITE",
      name: "Test User",
      email: "",
      mobile: "",
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.fieldErrors?.mobile).toBeDefined();
      expect(res.fieldErrors?.email).toBeDefined();
    }
  });

  test("still returns success if email, Inngest, duplicate note, audit log, and task all fail", async () => {
    (prismadb.crm_Contacts.findMany as jest.Mock).mockResolvedValueOnce([
      { id: "c1", first_name: "Dup", last_name: "User", email: "dup@example.com", mobile_phone: "9876543210" },
    ]);
    mockTaskCreate.mockRejectedValueOnce(new Error("task db fail"));
    mockInngestSend.mockRejectedValueOnce(new Error("inngest down"));
    mockNoteCreate.mockRejectedValueOnce(new Error("note fail"));
    mockAuditLog.mockRejectedValueOnce(new Error("audit fail"));
    mockRevalidatePath.mockImplementationOnce(() => {
      throw new Error("revalidate fail");
    });
    mockSendEmails.mockRejectedValueOnce(new Error("resend down"));

    const res = await createPublicEnquiry(
      {
        type: "PCD_FRANCHISE",
        source: "WEBSITE",
        name: "Resilient User",
        email: "dup@example.com",
        mobile: "9876543210",
      },
      { appUrl: "https://www.zencellhealthcare.com" }
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.refId).toBe("ZH-2026-12345");
      expect(res.trackingUrl).toContain("/track/");
    }
  });

  test("resolveAssignment fallback only queries valid AppRole enum values (no 'sales')", async () => {
    await resolveAssignment({ type: "PCD_FRANCHISE", state: "Delhi" });
    expect(mockUsersFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          role: { in: ["admin", "manager"] },
        }),
      })
    );
  });
});

describe("Phase 2: spam honeypot & Turnstile safety", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...originalEnv };
    delete process.env.TURNSTILE_SECRET_KEY;
    delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    mockSettingsFindUnique.mockResolvedValue(null);
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  test("honeypot returns 200 without creating a database row", async () => {
    const req = new Request("https://www.zencellhealthcare.com/api/public/enquiries", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "203.0.113.99",
      },
      body: JSON.stringify({
        type: "PCD_FRANCHISE",
        name: "Bot",
        mobile: "9999999999",
        website_url: "https://spam.example",
      }),
    });

    const res = await enquiryPost(req);
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.ok).toBe(true);
    expect(mockEnquiryCreate).not.toHaveBeenCalled();
  });

  test("skips Turnstile blocking when secret is set but no site key exists", async () => {
    process.env.TURNSTILE_SECRET_KEY = "secret-only";
    mockSettingsFindUnique.mockResolvedValue({ turnstile_site_key: null });
    const warnSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    const ok = await verifyTurnstileIfEnabled(null, "1.2.3.4");
    expect(ok).toBe(true);
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  test("rejects missing token when both secret and site key are configured", async () => {
    process.env.TURNSTILE_SECRET_KEY = "secret-key";
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "site-key";

    const ok = await verifyTurnstileIfEnabled(null, "1.2.3.4");
    expect(ok).toBe(false);
  });
});

describe("Phase 2: server-side idempotency & truthful HTTP statuses", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUsersFindMany.mockResolvedValue([{ id: "u-admin", created_on: new Date() }]);
    mockEnquiryGroupBy.mockResolvedValue([]);
    mockSettingsFindUnique.mockResolvedValue(null);
    (prismadb.crm_Enquiries.findUnique as jest.Mock).mockResolvedValue(null);
  });

  test("returns existing enquiry without creating duplicate when idempotency_key matches", async () => {
    (prismadb.crm_Enquiries.findUnique as jest.Mock).mockResolvedValueOnce({
      ref_id: "ZH-2026-99999",
      tracking_token: "tok_existing_12345",
    });

    const res = await createPublicEnquiry(
      {
        type: "PCD_FRANCHISE",
        source: "WEBSITE",
        name: "Repeat Click",
        mobile: "9876543210",
        idempotency_key: "idem-key-12345678",
      },
      { appUrl: "https://www.zencellhealthcare.com" }
    );

    expect(res).toEqual({
      ok: true,
      refId: "ZH-2026-99999",
      trackingToken: "tok_existing_12345",
      trackingUrl: "https://www.zencellhealthcare.com/track/tok_existing_12345",
    });
    expect(mockEnquiryCreate).not.toHaveBeenCalled();
    expect(mockSendEmails).not.toHaveBeenCalled();
    expect(mockInngestSend).not.toHaveBeenCalled();
  });

  test("recovers from concurrent P2002 race on idempotency_key", async () => {
    (prismadb.crm_Enquiries.findUnique as jest.Mock)
      .mockResolvedValueOnce(null) // initial idempotency check
      .mockResolvedValueOnce(null) // generateUniqueRefId
      .mockResolvedValueOnce({
        ref_id: "ZH-2026-77777",
        tracking_token: "tok_winner_12345",
      });
    mockEnquiryCreate.mockRejectedValueOnce(
      Object.assign(new Error("Unique constraint failed"), { code: "P2002" })
    );

    const res = await createPublicEnquiry(
      {
        type: "EXPORT",
        source: "WEBSITE",
        name: "Race User",
        email: "race@example.com",
        idempotency_key: "idem-race-12345678",
      },
      { appUrl: "https://www.zencellhealthcare.com" }
    );

    expect(res).toEqual({
      ok: true,
      refId: "ZH-2026-77777",
      trackingToken: "tok_winner_12345",
      trackingUrl: "https://www.zencellhealthcare.com/track/tok_winner_12345",
    });
  });

  test("POST /api/public/enquiries returns 503 (not 400) when DB is unreachable or unmigrated", async () => {
    const errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      (prismadb.crm_Enquiries.findUnique as jest.Mock).mockRejectedValueOnce(
        Object.assign(new Error("Can't reach database server"), { code: "P1001" })
      );

      const req = new Request("https://www.zencellhealthcare.com/api/public/enquiries", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "203.0.113.100",
          "x-idempotency-key": "idem-header-12345678",
        },
        body: JSON.stringify({
          type: "PCD_FRANCHISE",
          name: "DB Down User",
          mobile: "9876543210",
        }),
      });

      const res = await enquiryPost(req);
      expect(res.status).toBe(503);
      const data = await res.json();
      expect(data.ok).toBe(false);
    } finally {
      errSpy.mockRestore();
    }
  });

  test("POST /api/public/enquiries forwards X-Idempotency-Key header", async () => {
    mockEnquiryCreate.mockResolvedValueOnce({
      id: "enq-hdr",
      ref_id: "ZH-2026-55555",
      tracking_token: "tok_hdr_12345678",
      assigned_to: "u-admin",
    });

    const req = new Request("https://www.zencellhealthcare.com/api/public/enquiries", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "203.0.113.101",
        "x-idempotency-key": "idem-forwarded-9999",
      },
      body: JSON.stringify({
        type: "PCD_FRANCHISE",
        name: "Header User",
        mobile: "9876543219",
      }),
    });

    const res = await enquiryPost(req);
    expect(res.status).toBe(200);
    expect(mockEnquiryCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          idempotency_key: "idem-forwarded-9999",
        }),
      })
    );
  });
});
