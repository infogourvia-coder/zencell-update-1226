jest.mock("server-only", () => ({}), { virtual: true });

jest.mock("@/lib/prisma", () => ({
  prismadb: {
    crm_Enquiries: { findUnique: jest.fn(), update: jest.fn() },
    crm_Leads: { findUnique: jest.fn(), create: jest.fn() },
    crm_Opportunities: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    crm_Quotations: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    crm_QuotationLines: { deleteMany: jest.fn() },
    crm_QuotationRevisions: { create: jest.fn() },
    crm_Orders: { findUnique: jest.fn(), findFirst: jest.fn(), create: jest.fn() },
    crm_PipelineHistory: { create: jest.fn(), updateMany: jest.fn() },
    crm_ConfigOptions: { findMany: jest.fn().mockResolvedValue([]) },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(async (fn: any) => fn((prismadb as any))),
  },
}));

jest.mock("@/lib/authz", () => ({
  requirePermission: jest.fn(),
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

import Decimal from "decimal.js";
import { prismadb } from "@/lib/prisma";
import { requirePermission, requireRole } from "@/lib/authz";
import { computeQuotationTotals, isReasonRequiredForStage } from "@/lib/crm/pipeline";
import { serializeDecimals } from "@/lib/serialize-decimals";
import {
  convertEnquiryToLead,
  convertLeadToOpportunity,
  convertOpportunityToQuotation,
  convertQuotationToOrder,
} from "@/actions/crm/conversions";
import { createOrderFromEnquiry } from "@/actions/crm/orders/create-order-from-enquiry";
import { movePipelineStage } from "@/actions/crm/pipeline";
import { changeQuotationStatus, updateQuotation } from "@/actions/crm/quotations";

const mockPerm = requirePermission as jest.MockedFunction<typeof requirePermission>;
const mockRole = requireRole as jest.MockedFunction<typeof requireRole>;
const db = prismadb as any;

describe("Phase 4: Decimal quotation math & recursive serialization", () => {
  test("computeQuotationTotals calculates exact Decimal totals without float drift", () => {
    const res = computeQuotationTotals([
      { description: "Tab A", quantity: "3", unit_price: "0.10", discount_pct: "0", tax_pct: "12" },
      { description: "Cap B", quantity: "10", unit_price: "100.00", discount_pct: "10", tax_pct: "18" },
    ]);
    // Line 1: gross=0.30, disc=0.00, net=0.30, tax=0.04, total=0.34
    // Line 2: gross=1000.00, disc=100.00, net=900.00, tax=162.00, total=1062.00
    expect(res.subtotal.toFixed(2)).toBe("1000.30");
    expect(res.discount_total.toFixed(2)).toBe("100.00");
    expect(res.tax_total.toFixed(2)).toBe("162.04");
    expect(res.grand_total.toFixed(2)).toBe("1062.34");
  });

  test("serializeDecimals converts nested Decimal values while preserving Dates", () => {
    const now = new Date("2026-12-23T00:00:00.000Z");
    const serialized = serializeDecimals({
      total: new Decimal("123.45"),
      createdAt: now,
      lines: [{ qty: new Decimal("2.500"), total: new Decimal("25.00") }],
    });
    expect(serialized.total).toBe(123.45);
    expect(serialized.createdAt).toBe(now);
    expect(serialized.lines[0].qty).toBe(2.5);
    expect(serialized.lines[0].total).toBe(25);
  });
});

describe("Phase 4: Pipeline mandatory reasons & quotation status guards", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPerm.mockResolvedValue({ id: "u-sales", role: "user", department: "SALES", active: true });
  });

  test("LOST and CANCELLED require mandatory reason", async () => {
    expect(isReasonRequiredForStage("LOST")).toBe(true);
    expect(isReasonRequiredForStage("CANCELLED")).toBe(true);
    expect(isReasonRequiredForStage("NEGOTIATION")).toBe(false);

    const res = await movePipelineStage({
      opportunityId: "11111111-1111-4111-8111-111111111111",
      toStage: "LOST",
      reason: "   ",
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/reason is required/i);
    expect(db.crm_Opportunities.update).not.toHaveBeenCalled();
  });

  test("changeQuotationStatus requires reason when rejecting", async () => {
    const res = await changeQuotationStatus({
      id: "11111111-1111-4111-8111-111111111111",
      status: "REJECTED",
      reason: "",
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/reason is required/i);
  });

  test("updateQuotation blocks editing ACCEPTED quotations", async () => {
    db.crm_Quotations.findUnique.mockResolvedValueOnce({
      id: "11111111-1111-4111-8111-111111111111",
      status: "ACCEPTED",
      revision_number: 1,
      lines: [],
    });

    const res = await updateQuotation({
      id: "11111111-1111-4111-8111-111111111111",
      currency: "INR",
      lines: [{ description: "Item", quantity: 1, unit_price: 100, discount_pct: 0, tax_pct: 0 }],
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/Accepted quotations are locked/i);
  });
});

describe("Phase 4: One-time idempotent conversions (double-click & P2002 race)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPerm.mockResolvedValue({ id: "u-sales", role: "manager", department: "SALES", active: true });
    mockRole.mockResolvedValue({ id: "u-mgr", role: "manager" } as any);
  });

  test("convertEnquiryToLead returns existing lead on double click", async () => {
    db.crm_Leads.findUnique.mockResolvedValueOnce({ id: "lead-existing" });
    const res = await convertEnquiryToLead("enq-1");
    expect(res).toEqual({ ok: true, id: "lead-existing", alreadyConverted: true });
    expect(db.crm_Leads.create).not.toHaveBeenCalled();
  });

  test("convertEnquiryToLead recovers from concurrent P2002 race", async () => {
    db.crm_Leads.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: "lead-winner" });
    db.crm_Enquiries.findUnique.mockResolvedValueOnce({
      id: "enq-1",
      name: "Asha Pharma",
      email: "a@b.com",
    });
    db.crm_Leads.create.mockRejectedValueOnce(
      Object.assign(new Error("Unique violation"), { code: "P2002" })
    );

    const res = await convertEnquiryToLead("enq-1");
    expect(res).toEqual({ ok: true, id: "lead-winner", alreadyConverted: true });
  });

  test("convertLeadToOpportunity returns existing opportunity on double click", async () => {
    db.crm_Opportunities.findUnique.mockResolvedValueOnce({ id: "opp-existing" });
    const res = await convertLeadToOpportunity("lead-1");
    expect(res).toEqual({ ok: true, id: "opp-existing", alreadyConverted: true });
    expect(db.crm_Opportunities.create).not.toHaveBeenCalled();
  });

  test("convertOpportunityToQuotation returns existing quotation on double click", async () => {
    db.crm_Quotations.findUnique.mockResolvedValueOnce({
      id: "qt-existing",
      quotation_number: "QT-2026-0001",
    });
    const res = await convertOpportunityToQuotation("opp-1");
    expect(res).toEqual({
      ok: true,
      id: "qt-existing",
      quotationNumber: "QT-2026-0001",
      alreadyConverted: true,
    });
    expect(db.crm_Quotations.create).not.toHaveBeenCalled();
  });

  test("convertQuotationToOrder returns existing order on double click", async () => {
    db.crm_Orders.findUnique.mockResolvedValueOnce({
      id: "ord-existing",
      order_number: "SO-2026-0001",
    });
    const res = await convertQuotationToOrder("qt-1");
    expect(res).toEqual({
      ok: true,
      id: "ord-existing",
      orderNumber: "SO-2026-0001",
      alreadyConverted: true,
    });
    expect(db.crm_Orders.create).not.toHaveBeenCalled();
  });

  test("createOrderFromEnquiry returns existing order instead of creating duplicate", async () => {
    db.crm_Enquiries.findUnique.mockResolvedValueOnce({
      id: "11111111-1111-4111-8111-111111111111",
      ref_id: "ZH-2026-00001",
      account_id: null,
      assigned_to: null,
    });
    db.crm_Orders.findFirst.mockResolvedValueOnce({
      id: "ord-existing",
      order_number: "ORD-ZH-2026-00001",
    });

    const res = await createOrderFromEnquiry({
      enquiryId: "11111111-1111-4111-8111-111111111111",
      order_number: "ORD-NEW",
      product_name: "Test Tab",
      quantity: 100,
      confirm_immediately: false,
    });
    expect(res).toEqual({
      ok: true,
      orderId: "ord-existing",
      orderNumber: "ORD-ZH-2026-00001",
      alreadyConverted: true,
    });
    expect(db.crm_Orders.create).not.toHaveBeenCalled();
  });
});
