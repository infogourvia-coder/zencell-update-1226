jest.mock("server-only", () => ({}), { virtual: true });

import { createHmac } from "crypto";

const mockEnquiryFindUnique = jest.fn();
const mockEnquiryFindMany = jest.fn();
const mockEnquiryCreate = jest.fn();
const mockOrderFindUnique = jest.fn();
const mockOrderCreate = jest.fn();
const mockRequireRole = jest.fn();
const mockRequireAuthenticated = jest.fn();
const mockConfirmOrder = jest.fn();

jest.mock("@/lib/prisma", () => ({
  prismadb: {
    crm_Enquiries: {
      findUnique: (...args: any[]) => mockEnquiryFindUnique(...args),
      findMany: (...args: any[]) => mockEnquiryFindMany(...args),
      create: (...args: any[]) => mockEnquiryCreate(...args),
    },
    crm_Orders: {
      findFirst: jest.fn().mockResolvedValue(null),
      findUnique: (...args: any[]) => mockOrderFindUnique(...args),
      create: (...args: any[]) => mockOrderCreate(...args),
    },
  },
}));

jest.mock("@/lib/enquiries/server", () => ({
  ensureDefaultStages: jest.fn().mockResolvedValue(undefined),
  generateUniqueRefId: jest.fn().mockResolvedValue("ZH-2026-55555"),
  getDefaultStageName: jest.fn().mockResolvedValue("New"),
  resolveAssignment: jest.fn().mockResolvedValue("u-sales-1"),
}));

jest.mock("@/lib/authz", () => ({
  requireRole: (...args: any[]) => mockRequireRole(...args),
  requireAuthenticated: (...args: any[]) => mockRequireAuthenticated(...args),
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
}));

jest.mock("@/actions/crm/orders/confirm-order", () => ({
  confirmOrder: (...args: any[]) => mockConfirmOrder(...args),
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

import { verifyMetaSignature, verifySecretKey } from "@/lib/ad-webhooks";
import { GET as metaGet, POST as metaPost } from "@/app/api/crm/webhooks/meta-leads/route";
import { POST as googlePost } from "@/app/api/crm/webhooks/google-leads/route";
import { createOrderFromEnquiry } from "@/actions/crm/orders/create-order-from-enquiry";
import { getCampaignAttributionReport } from "@/actions/reports/campaign-value";

describe("Phase 7B: Meta & Google lead webhooks", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = {
      ...originalEnv,
      META_APP_SECRET: "meta-secret",
      META_VERIFY_TOKEN: "meta-verify",
      GOOGLE_LEAD_WEBHOOK_KEY: "google-key-123",
    };
    mockEnquiryFindUnique.mockResolvedValue(null);
    mockEnquiryCreate.mockResolvedValue({ id: "enq-1", ref_id: "ZH-2026-55555" });
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  test("verifyMetaSignature checks HMAC-SHA256 accurately", () => {
    const body = JSON.stringify({ hello: "world" });
    const sig = "sha256=" + createHmac("sha256", "meta-secret").update(body).digest("hex");
    expect(verifyMetaSignature(body, sig, "meta-secret")).toBe(true);
    expect(verifyMetaSignature(body, "sha256=deadbeef", "meta-secret")).toBe(false);
    expect(verifySecretKey("abc", "abc")).toBe(true);
    expect(verifySecretKey("abc", "xyz")).toBe(false);
  });

  test("Meta GET handshake verifies token", async () => {
    const okReq = new Request(
      "https://www.zencellhealthcare.com/api/crm/webhooks/meta-leads?hub.mode=subscribe&hub.verify_token=meta-verify&hub.challenge=12345"
    );
    const okRes = await metaGet(okReq);
    expect(okRes.status).toBe(200);
    expect(await okRes.text()).toBe("12345");

    const badReq = new Request(
      "https://www.zencellhealthcare.com/api/crm/webhooks/meta-leads?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=12345"
    );
    expect((await metaGet(badReq)).status).toBe(403);
  });

  test("Meta POST rejects bad signature and deduplicates repeated leadgen_id", async () => {
    const body = JSON.stringify({
      entry: [{ changes: [{ field: "leadgen", value: { leadgen_id: "lg-1", full_name: "Ravi", phone_number: "9876543210", campaign_name: "PCD-Q4" } }] }],
    });

    const badRes = await metaPost(
      new Request("https://www.zencellhealthcare.com/api/crm/webhooks/meta-leads", {
        method: "POST",
        headers: { "content-type": "application/json", "x-hub-signature-256": "sha256=bad", "x-forwarded-for": "10.1.0.1" },
        body,
      })
    );
    expect(badRes.status).toBe(401);

    const goodSig = "sha256=" + createHmac("sha256", "meta-secret").update(body).digest("hex");
    const first = await metaPost(
      new Request("https://www.zencellhealthcare.com/api/crm/webhooks/meta-leads", {
        method: "POST",
        headers: { "content-type": "application/json", "x-hub-signature-256": goodSig, "x-forwarded-for": "10.1.0.2" },
        body,
      })
    );
    expect(await first.json()).toEqual({ ok: true, created: 1, duplicates: 0 });

    mockEnquiryFindUnique.mockResolvedValueOnce({ id: "enq-1" });
    const dup = await metaPost(
      new Request("https://www.zencellhealthcare.com/api/crm/webhooks/meta-leads", {
        method: "POST",
        headers: { "content-type": "application/json", "x-hub-signature-256": goodSig, "x-forwarded-for": "10.1.0.3" },
        body,
      })
    );
    expect(await dup.json()).toEqual({ ok: true, created: 0, duplicates: 1 });
  });

  test("Google POST validates key and deduplicates lead_id", async () => {
    const payload = {
      lead_id: "g-999",
      google_key: "google-key-123",
      campaign_id: "camp-42",
      gcl_id: "gclid-abc",
      user_column_data: [
        { column_id: "FULL_NAME", string_value: "Sunita" },
        { column_id: "PHONE_NUMBER", string_value: "+919876500000" },
        { column_id: "EMAIL", string_value: "sunita@example.com" },
      ],
    };

    const res = await googlePost(
      new Request("https://www.zencellhealthcare.com/api/crm/webhooks/google-leads", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "10.2.0.1" },
        body: JSON.stringify(payload),
      })
    );
    expect(res.status).toBe(201);
    expect(mockEnquiryCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          source: "GOOGLE_ADS",
          external_lead_id: "google:g-999",
          gclid: "gclid-abc",
        }),
      })
    );

    mockEnquiryFindUnique.mockResolvedValueOnce({ id: "enq-1", ref_id: "ZH-2026-55555" });
    const dupRes = await googlePost(
      new Request("https://www.zencellhealthcare.com/api/crm/webhooks/google-leads", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "10.2.0.2" },
        body: JSON.stringify(payload),
      })
    );
    expect((await dupRes.json()).duplicate).toBe(true);
  });
});

describe("Phase 7B: enquiry → order & campaign value report", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRequireRole.mockResolvedValue({ id: "u-mgr", role: "manager" });
    mockRequireAuthenticated.mockResolvedValue({ id: "u-mgr", role: "manager" });
    mockEnquiryFindUnique.mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000020",
      ref_id: "ZH-2026-55555",
      account_id: null,
      assigned_to: "u-sales-1",
    });
    mockOrderFindUnique.mockResolvedValue(null);
    mockOrderCreate.mockResolvedValue({ id: "ord-ad-1", order_number: "ORD-AD-1" });
    mockConfirmOrder.mockResolvedValue({ ok: true });
  });

  test("createOrderFromEnquiry links source_enquiry_id and starts Phase 7 tasks", async () => {
    const res = await createOrderFromEnquiry({
      enquiryId: "00000000-0000-4000-8000-000000000020",
      order_number: "ORD-AD-1",
      product_name: "Amoxyclav 625",
      quantity: 200,
      order_value: 75000,
      confirm_immediately: true,
    });
    expect(res.ok).toBe(true);
    expect(mockOrderCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          source_enquiry_id: "00000000-0000-4000-8000-000000000020",
          order_value: 75000,
        }),
      })
    );
    expect(mockConfirmOrder).toHaveBeenCalledWith("ord-ad-1");
  });

  test("getCampaignAttributionReport aggregates enquiries, orders, and value", async () => {
    mockEnquiryFindMany.mockResolvedValue([
      { utm_campaign: "PCD-Q4", source: "META_ADS", orders: [{ id: "o1", order_value: 50000 }] },
      { utm_campaign: "PCD-Q4", source: "META_ADS", orders: [] },
      { utm_campaign: "Search-Brand", source: "GOOGLE_ADS", orders: [{ id: "o2", order_value: 120000 }] },
    ]);

    const rows = await getCampaignAttributionReport();
    expect(rows).toEqual([
      { campaign: "Search-Brand", enquiries: 1, orders: 1, orderValue: 120000 },
      { campaign: "PCD-Q4", enquiries: 2, orders: 1, orderValue: 50000 },
    ]);
  });
});
