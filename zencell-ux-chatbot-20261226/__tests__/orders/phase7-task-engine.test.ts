jest.mock("server-only", () => ({}), { virtual: true });

const mockRequireAuthenticated = jest.fn();
const mockRequireRole = jest.fn();
const mockOrderFindUnique = jest.fn();
const mockOrderUpdate = jest.fn();
const mockTaskFindFirst = jest.fn();
const mockTaskFindUnique = jest.fn();
const mockTaskCreate = jest.fn();
const mockTaskUpdate = jest.fn();
const mockTaskUpdateMany = jest.fn();
const mockTaskCount = jest.fn();
const mockDispatchCreate = jest.fn();
const mockUserFindUnique = jest.fn();
const mockRulesFindMany = jest.fn();

jest.mock("@/lib/prisma", () => ({
  prismadb: {
    crm_Orders: {
      findUnique: (...args: any[]) => mockOrderFindUnique(...args),
      update: (...args: any[]) => mockOrderUpdate(...args),
    },
    crm_OrderTasks: {
      findFirst: (...args: any[]) => mockTaskFindFirst(...args),
      findUnique: (...args: any[]) => mockTaskFindUnique(...args),
      create: (...args: any[]) => mockTaskCreate(...args),
      update: (...args: any[]) => mockTaskUpdate(...args),
      updateMany: (...args: any[]) => mockTaskUpdateMany(...args),
      count: (...args: any[]) => mockTaskCount(...args),
    },
    crm_Dispatches: {
      create: (...args: any[]) => mockDispatchCreate(...args),
    },
    crm_OrderWorkflowRules: {
      findMany: (...args: any[]) => mockRulesFindMany(...args),
    },
    users: {
      findUnique: (...args: any[]) => mockUserFindUnique(...args),
    },
  },
}));

jest.mock("@/lib/authz", () => ({
  requireAuthenticated: (...args: any[]) => mockRequireAuthenticated(...args),
  requireRole: (...args: any[]) => mockRequireRole(...args),
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

import {
  canUserReleaseQa,
  DEFAULT_WORKFLOW_RULES,
  getNextRulesAfterStage,
  getProgressStepIndex,
  isDispatchBlocked,
} from "@/lib/orders/workflow";
import { confirmOrder } from "@/actions/crm/orders/confirm-order";
import { updateOrderTaskStatus } from "@/actions/crm/orders/order-tasks";
import {
  createDispatchForOrder,
  releaseOrderFromQa,
} from "@/actions/crm/orders/qa-and-dispatch";

describe("Phase 7: workflow helpers", () => {
  test("RM and PM share parallel_group RM_PM and advance to MANUFACTURING", () => {
    const next = getNextRulesAfterStage("RM_PROCUREMENT", DEFAULT_WORKFLOW_RULES);
    expect(next.map((r) => r.stage)).toEqual(["MANUFACTURING"]);

    const afterMfg = getNextRulesAfterStage("MANUFACTURING", DEFAULT_WORKFLOW_RULES);
    expect(afterMfg.map((r) => r.stage)).toEqual(["QC"]);

    const afterQc = getNextRulesAfterStage("QC", DEFAULT_WORKFLOW_RULES);
    expect(afterQc.map((r) => r.stage)).toEqual(["QA_RELEASE"]);

    const afterQa = getNextRulesAfterStage("QA_RELEASE", DEFAULT_WORKFLOW_RULES);
    expect(afterQa.map((r) => r.stage)).toEqual(["DISPATCH"]);
  });

  test("isDispatchBlocked enforces QA release and QC hold", () => {
    expect(isDispatchBlocked({ status: "QC_HOLD", qa_released: true })).toBe(true);
    expect(isDispatchBlocked({ status: "READY_FOR_DISPATCH", qa_released: false })).toBe(true);
    expect(isDispatchBlocked({ status: "CANCELLED", qa_released: true })).toBe(true);
    expect(isDispatchBlocked({ status: "READY_FOR_DISPATCH", qa_released: true })).toBe(false);
  });

  test("canUserReleaseQa strictly requires an active QA department user (no admin/manager bypass)", () => {
    expect(canUserReleaseQa({ role: "admin", department: null })).toBe(false);
    expect(canUserReleaseQa({ role: "manager", department: "SALES" })).toBe(false);
    expect(canUserReleaseQa({ role: "admin", department: "QA", active: false })).toBe(false);
    expect(canUserReleaseQa({ role: "user", department: "QA", active: true })).toBe(true);
    expect(canUserReleaseQa({ role: "user", department: "QC" })).toBe(false);
    expect(canUserReleaseQa({ role: "user", department: "DISPATCH" })).toBe(false);
  });

  test("progress bar maps stages cleanly", () => {
    expect(getProgressStepIndex("ORDER_CONFIRMED", "CONFIRMED")).toBe(0);
    expect(getProgressStepIndex("RM_PROCUREMENT", "IN_PRODUCTION")).toBe(1);
    expect(getProgressStepIndex("MANUFACTURING", "IN_PRODUCTION")).toBe(2);
    expect(getProgressStepIndex("QC", "QC_PENDING")).toBe(3);
    expect(getProgressStepIndex("QA_RELEASE", "QC_PENDING")).toBe(4);
    expect(getProgressStepIndex("PACKING", "IN_PRODUCTION")).toBe(5);
    expect(getProgressStepIndex("DISPATCH", "READY_FOR_DISPATCH")).toBe(6);
  });
});

describe("Phase 7: task engine & QA release gate", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRequireRole.mockResolvedValue({ id: "u-mgr", role: "manager", email: "mgr@example.com" });
    mockRequireAuthenticated.mockResolvedValue({ id: "u-staff", role: "user", email: "staff@example.com" });
    mockRulesFindMany.mockResolvedValue([]);
    mockTaskFindFirst.mockResolvedValue(null);
    mockTaskCreate.mockImplementation(async ({ data }: any) => ({
      id: `task-${data.stage}`,
      stage: data.stage,
      department: data.department,
    }));
    mockOrderUpdate.mockResolvedValue({ id: "ord-1" });
    mockTaskUpdate.mockResolvedValue({ id: "t1" });
    mockTaskUpdateMany.mockResolvedValue({ count: 1 });
  });

  test("confirmOrder spawns RM and PM tasks in parallel", async () => {
    mockOrderFindUnique.mockResolvedValue({
      id: "ord-1",
      order_number: "PO-2026-001",
      status: "DRAFT",
      items: [{ product_name: "Para 650", quantity: 100, unit: "boxes" }],
    });

    const res = await confirmOrder("ord-1");
    expect(res.ok).toBe(true);
    expect(res.tasksCreated).toBe(2);
    expect(mockTaskCreate.mock.calls.map((c) => c[0].data.stage)).toEqual([
      "RM_PROCUREMENT",
      "PM_PROCUREMENT",
    ]);
  });

  test("completing RM while PM is open does NOT advance to MANUFACTURING", async () => {
    mockTaskFindUnique.mockResolvedValue({
      id: "t-rm",
      orderId: "ord-1",
      stage: "RM_PROCUREMENT",
      parallel_group: "RM_PM",
      status: "ACCEPTED",
      assigned_to: "u-staff",
      order: { order_number: "PO-2026-001", items: [] },
    });
    mockTaskCount.mockResolvedValue(1); // PM still open

    const res = await updateOrderTaskStatus({ taskId: "t-rm", status: "DONE" });
    expect(res.ok).toBe(true);
    expect(mockOrderUpdate).not.toHaveBeenCalled();
    expect(mockTaskCreate).not.toHaveBeenCalled();
  });

  test("completing last parallel task spawns MANUFACTURING task", async () => {
    mockTaskFindUnique.mockResolvedValue({
      id: "t-pm",
      orderId: "ord-1",
      stage: "PM_PROCUREMENT",
      parallel_group: "RM_PM",
      status: "ACCEPTED",
      assigned_to: "u-staff",
      order: {
        order_number: "PO-2026-001",
        items: [{ product_name: "Para 650", quantity: 100, unit: "boxes" }],
      },
    });
    mockTaskCount.mockResolvedValue(0); // both RM & PM done

    const res = await updateOrderTaskStatus({ taskId: "t-pm", status: "DONE" });
    expect(res.ok).toBe(true);
    expect(mockOrderUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ current_stage: "MANUFACTURING" }),
      })
    );
    expect(mockTaskCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ stage: "MANUFACTURING", department: "PRODUCTION" }),
      })
    );
  });

  test("blocking a QC task automatically puts order on QC_HOLD", async () => {
    mockTaskFindUnique.mockResolvedValue({
      id: "t-qc",
      orderId: "ord-1",
      stage: "QC",
      parallel_group: null,
      status: "IN_PROGRESS",
      assigned_to: "u-staff",
      order: { order_number: "PO-2026-001", items: [] },
    });

    await updateOrderTaskStatus({
      taskId: "t-qc",
      status: "BLOCKED",
      note: "Moisture test failed",
    });

    expect(mockOrderUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "QC_HOLD",
          qa_released: false,
          qc_hold_reason: "Moisture test failed",
        }),
      })
    );
  });

  test("dispatch is blocked until QA releases order", async () => {
    mockRequireAuthenticated.mockResolvedValueOnce({ id: "u-dispatch", role: "user", email: "dsp@example.com" });
    mockUserFindUnique.mockResolvedValueOnce({ role: "user", department: "DISPATCH", active: true });
    mockOrderFindUnique.mockResolvedValue({
      id: "ord-1",
      order_number: "PO-2026-001",
      status: "QC_HOLD",
      qa_released: false,
    });

    const res = await createDispatchForOrder({ orderId: "ord-1" });
    expect(res.error).toContain("QA releases");
    expect(mockDispatchCreate).not.toHaveBeenCalled();
  });

  test("QA department staff can release order from QA and spawn DISPATCH task", async () => {
    mockRequireAuthenticated.mockResolvedValue({ id: "u-qa", role: "user", email: "qa@example.com" });
    mockUserFindUnique.mockResolvedValue({ role: "user", department: "QA" });
    mockOrderFindUnique.mockResolvedValue({
      id: "ord-1",
      order_number: "PO-2026-001",
      status: "QC_HOLD",
      items: [],
    });

    const res = await releaseOrderFromQa({ orderId: "ord-1", note: "Retest passed" });
    expect(res.ok).toBe(true);
    expect(mockOrderUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          qa_released: true,
          qa_released_by: "u-qa",
          status: "READY_FOR_DISPATCH",
        }),
      })
    );
    expect(mockTaskCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ stage: "DISPATCH", department: "DISPATCH" }),
      })
    );
  });
});
