jest.mock("server-only", () => ({}), { virtual: true });

const mockRequireAuthenticated = jest.fn();
const mockRequireRole = jest.fn();
const mockTaskFindUnique = jest.fn();
const mockTplFindFirst = jest.fn();
const mockQueueCreate = jest.fn();
const mockQueueFindUnique = jest.fn();
const mockQueueUpdate = jest.fn();
const mockGenLink = jest.fn();

jest.mock("@/lib/prisma", () => ({
  prismadb: {
    crm_OrderTasks: {
      findUnique: (...args: any[]) => mockTaskFindUnique(...args),
    },
    crm_WhatsAppTemplates: {
      findFirst: (...args: any[]) => mockTplFindFirst(...args),
    },
    crm_WhatsAppQueue: {
      create: (...args: any[]) => mockQueueCreate(...args),
      findUnique: (...args: any[]) => mockQueueFindUnique(...args),
      update: (...args: any[]) => mockQueueUpdate(...args),
    },
  },
}));

jest.mock("@/lib/authz", () => ({
  requireAuthenticated: (...args: any[]) => mockRequireAuthenticated(...args),
  requireRole: (...args: any[]) => mockRequireRole(...args),
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
}));

jest.mock("@/actions/crm/orders/staff-links", () => ({
  generateTaskUpdateLink: (...args: any[]) => mockGenLink(...args),
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

import {
  buildWaMeUrl,
  DEFAULT_WA_TEMPLATES,
  normalizePhoneForWaMe,
  renderWhatsAppTemplate,
} from "@/lib/whatsapp";
import {
  markWhatsAppQueueOpened,
  markWhatsAppQueueSent,
  queueWhatsAppForTask,
} from "@/actions/crm/whatsapp-queue";

describe("Phase 8: click-to-send WhatsApp (wa.me only)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRequireRole.mockResolvedValue({ id: "u-mgr", role: "manager" });
    mockRequireAuthenticated.mockResolvedValue({ id: "u-mgr", role: "manager" });
    mockTplFindFirst.mockResolvedValue(null);
    mockGenLink.mockResolvedValue({ ok: true, url: "https://www.zencellhealthcare.com/en/u/tok" });
    mockQueueCreate.mockImplementation(async ({ data }: any) => ({ id: "q1", ...data }));
    mockQueueUpdate.mockResolvedValue({ id: "q1" });
  });

  test("normalizes Indian phone and builds wa.me URL", () => {
    expect(normalizePhoneForWaMe("9876543210")).toBe("919876543210");
    expect(normalizePhoneForWaMe("+91 98765-43210")).toBe("919876543210");
    expect(buildWaMeUrl("9876543210", "Hi team")).toBe(
      "https://wa.me/919876543210?text=Hi%20team"
    );
    expect(buildWaMeUrl("", "Hi")).toBeNull();
  });

  test("renders English & Hindi templates with safe task variables only", () => {
    const en = renderWhatsAppTemplate(DEFAULT_WA_TEMPLATES.new_task.en, {
      name: "Ravi",
      order_no: "PO-101",
      stage: "Production",
      product: "Para 650",
      qty: "500 boxes",
      due: "25 Dec",
      link: "https://www.zencellhealthcare.com/en/u/tok",
    });
    expect(en).toContain("Ravi");
    expect(en).toContain("PO-101");
    expect(en).toContain("Para 650");
    expect(en).toContain("/en/u/tok");
    expect(en).not.toContain("{");

    const hi = renderWhatsAppTemplate(DEFAULT_WA_TEMPLATES.qc_hold.hi, {
      name: "अमित",
      order_no: "PO-101",
      product: "Para 650",
      batch: "B-12",
      link: "https://www.zencellhealthcare.com/en/u/tok",
    });
    expect(hi).toContain("QC होल्ड");
    expect(hi).toContain("B-12");
  });

  test("refuses to queue message when staff has no consent", async () => {
    mockTaskFindUnique.mockResolvedValue({
      id: "t1",
      orderId: "o1",
      stage: "MANUFACTURING",
      department: "PRODUCTION",
      product_summary: "Para 650",
      quantity: 500,
      unit: "boxes",
      due_at: null,
      order: { order_number: "PO-101" },
      batch: null,
      assignee: {
        id: "u-prod",
        name: "Ravi",
        email: "ravi@example.com",
        whatsapp_number: "+919876543210",
        whatsapp_consent: false,
        department: "PRODUCTION",
      },
    });

    const res = await queueWhatsAppForTask({ taskId: "t1", event: "new_task" });
    expect(res.error).toContain("consent");
    expect(mockQueueCreate).not.toHaveBeenCalled();
  });

  test("queues personalized wa.me message and tracks OPENED / MARKED_SENT", async () => {
    mockTaskFindUnique.mockResolvedValue({
      id: "t1",
      orderId: "o1",
      stage: "MANUFACTURING",
      department: "PRODUCTION",
      product_summary: "Para 650",
      quantity: 500,
      unit: "boxes",
      due_at: null,
      order: { order_number: "PO-101" },
      batch: { batch_number: "B-12" },
      assignee: {
        id: "u-prod",
        name: "Ravi",
        email: "ravi@example.com",
        whatsapp_number: "+919876543210",
        whatsapp_consent: true,
        department: "PRODUCTION",
      },
    });

    const q = await queueWhatsAppForTask({ taskId: "t1", event: "new_task", locale: "en" });
    expect(q.ok).toBe(true);
    expect(q.data?.wa_url).toContain("https://wa.me/919876543210?text=");
    expect(q.data?.status).toBe("QUEUED");

    mockQueueFindUnique.mockResolvedValue({ id: "q1", sender_user_id: "u-mgr", status: "QUEUED" });
    await markWhatsAppQueueOpened("q1");
    expect(mockQueueUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "OPENED", opened_by: "u-mgr" }),
      })
    );

    mockQueueFindUnique.mockResolvedValue({ id: "q1", sender_user_id: "u-mgr", status: "OPENED" });
    await markWhatsAppQueueSent("q1");
    expect(mockQueueUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "MARKED_SENT", marked_sent_by: "u-mgr" }),
      })
    );
  });
});
