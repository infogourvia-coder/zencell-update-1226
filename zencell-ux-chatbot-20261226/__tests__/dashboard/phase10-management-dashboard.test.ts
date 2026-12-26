jest.mock("@/lib/prisma", () => ({
  prismadb: {
    crm_OrderTasks: {
      findUnique: jest.fn(),
    },
    users: {
      findUnique: jest.fn(),
    },
    crm_WhatsAppQueue: {
      create: jest.fn(),
    },
    crm_WhatsAppTemplates: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
  },
}));

jest.mock("@/lib/authz", () => ({
  requireAuthenticated: jest.fn(),
  requireRole: jest.fn(),
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

import { prismadb } from "@/lib/prisma";
import { requireRole } from "@/lib/authz";
import {
  calculateAverageHours,
  calculatePercentage,
  isTaskOverdue,
} from "@/lib/dashboard-metrics";
import { escalateOverdueTaskToManager } from "@/actions/crm/whatsapp-queue";

const mockRequireRole = requireRole as jest.MockedFunction<typeof requireRole>;
const db = prismadb as any;

describe("Phase 10: Management dashboard metrics & escalation", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("calculateAverageHours handles empty, invalid, and multi-entry durations", () => {
    expect(calculateAverageHours([])).toBeNull();
    expect(calculateAverageHours([-5000])).toBeNull();
    expect(calculateAverageHours([3_600_000, 7_200_000])).toBe(1.5);
  });

  test("calculatePercentage handles zero denominator safely", () => {
    expect(calculatePercentage(5, 0)).toBe(0);
    expect(calculatePercentage(3, 8)).toBe(37.5);
  });

  test("isTaskOverdue skips DONE/CANCELLED and future tasks", () => {
    const now = new Date("2026-12-22T12:00:00Z");
    expect(isTaskOverdue("2026-12-22T10:00:00Z", "IN_PROGRESS", now)).toBe(true);
    expect(isTaskOverdue("2026-12-22T10:00:00Z", "DONE", now)).toBe(false);
    expect(isTaskOverdue("2026-12-22T15:00:00Z", "NEW", now)).toBe(false);
    expect(isTaskOverdue(null, "NEW", now)).toBe(false);
  });

  test("escalateOverdueTaskToManager queues delay wa.me message to assignee manager", async () => {
    mockRequireRole.mockResolvedValue({ id: "admin-1", role: "admin" });
    db.crm_OrderTasks.findUnique.mockResolvedValue({
      id: "task-1",
      orderId: "ord-1",
      stage: "PRODUCTION",
      department: "PRODUCTION",
      product_summary: "Paracetamol 650",
      quantity: 500,
      unit: "Boxes",
      due_at: new Date("2026-12-20T10:00:00Z"),
      order: { order_number: "ORD-1001" },
      batch: { batch_number: "B-01" },
      assignee: { id: "u-1", name: "Ramesh", email: "ramesh@example.com", reports_to: "mgr-1" },
    });
    db.users.findUnique.mockResolvedValue({
      id: "mgr-1",
      name: "Manager Sharma",
      email: "mgr@example.com",
      whatsapp_number: "+919876543210",
      whatsapp_consent: true,
      department: "PRODUCTION",
    });
    db.crm_WhatsAppQueue.create.mockImplementation(async ({ data }: any) => ({
      id: "q-1",
      wa_url: data.wa_url,
      status: data.status,
    }));

    const res = await escalateOverdueTaskToManager("task-1", "en");
    expect(res.ok).toBe(true);
    expect(db.crm_WhatsAppQueue.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          sender_user_id: "mgr-1",
          recipient_user_id: "mgr-1",
          event: "delay",
          status: "QUEUED",
          wa_url: expect.stringContaining("https://wa.me/919876543210?text="),
        }),
      })
    );
  });

  test("escalateOverdueTaskToManager refuses when manager lacks WhatsApp consent", async () => {
    mockRequireRole.mockResolvedValue({ id: "admin-1", role: "admin" });
    db.crm_OrderTasks.findUnique.mockResolvedValue({
      id: "task-1",
      orderId: "ord-1",
      stage: "QC",
      department: "QC",
      order: { order_number: "ORD-1002" },
      batch: null,
      assignee: { id: "u-2", name: "Sita", email: "sita@example.com", reports_to: "mgr-2" },
    });
    db.users.findUnique.mockResolvedValue({
      id: "mgr-2",
      name: "Manager Verma",
      email: "mgr2@example.com",
      whatsapp_number: "+919876543211",
      whatsapp_consent: false,
      department: "QC",
    });

    const res = await escalateOverdueTaskToManager("task-1", "en");
    expect(res.error).toMatch(/consent/i);
    expect(db.crm_WhatsAppQueue.create).not.toHaveBeenCalled();
  });
});
