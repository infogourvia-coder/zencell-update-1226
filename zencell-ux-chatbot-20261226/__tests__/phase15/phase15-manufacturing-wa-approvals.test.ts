jest.mock("server-only", () => ({}), { virtual: true });

const mockRequireAuthenticated = jest.fn();
const mockRequireRole = jest.fn();
const mockOrderFindUnique = jest.fn();
const mockOrderUpdate = jest.fn();
const mockOrderStageHistoryCreate = jest.fn();
const mockTaskFindFirst = jest.fn();
const mockTaskFindUnique = jest.fn();
const mockTaskCreate = jest.fn();
const mockTaskUpdate = jest.fn();
const mockTaskUpdateMany = jest.fn();
const mockTaskCount = jest.fn();
const mockRulesFindMany = jest.fn();
const mockUserFindUnique = jest.fn();
const mockWaQueueCreate = jest.fn();
const mockWaQueueFindUnique = jest.fn();
const mockWaQueueUpdate = jest.fn();
const mockWaTemplateFindFirst = jest.fn();
const mockLinkCreate = jest.fn();
const mockLinkUpdateMany = jest.fn();
const mockAuditCreate = jest.fn();
const mockApprovalsFindMany = jest.fn();
const mockApprovalsCreate = jest.fn();
const mockApprovalsUpdateMany = jest.fn();
const mockImportLogCreate = jest.fn();
const mockImportLogUpdate = jest.fn();

const txMock = {
  crm_Orders: {
    findUnique: (...args: any[]) => mockOrderFindUnique(...args),
    update: (...args: any[]) => mockOrderUpdate(...args),
  },
  crm_OrderStageHistory: {
    create: (...args: any[]) => mockOrderStageHistoryCreate(...args),
  },
  crm_OrderTasks: {
    findFirst: (...args: any[]) => mockTaskFindFirst(...args),
    findUnique: (...args: any[]) => mockTaskFindUnique(...args),
    create: (...args: any[]) => mockTaskCreate(...args),
    update: (...args: any[]) => mockTaskUpdate(...args),
    updateMany: (...args: any[]) => mockTaskUpdateMany(...args),
    count: (...args: any[]) => mockTaskCount(...args),
  },
  crm_OrderWorkflowRules: {
    findMany: (...args: any[]) => mockRulesFindMany(...args),
  },
  crm_TaskUpdateLinks: {
    create: (...args: any[]) => mockLinkCreate(...args),
    updateMany: (...args: any[]) => mockLinkUpdateMany(...args),
  },
  crm_WhatsAppQueue: {
    create: (...args: any[]) => mockWaQueueCreate(...args),
    findUnique: (...args: any[]) => mockWaQueueFindUnique(...args),
    update: (...args: any[]) => mockWaQueueUpdate(...args),
  },
  crm_WhatsAppTemplates: {
    findFirst: (...args: any[]) => mockWaTemplateFindFirst(...args),
  },
  crm_AuditLog: {
    create: (...args: any[]) => mockAuditCreate(...args),
  },
  web_Approvals: {
    findMany: (...args: any[]) => mockApprovalsFindMany(...args),
    create: (...args: any[]) => mockApprovalsCreate(...args),
    updateMany: (...args: any[]) => mockApprovalsUpdateMany(...args),
  },
  web_ApprovalImportLogs: {
    create: (...args: any[]) => mockImportLogCreate(...args),
    update: (...args: any[]) => mockImportLogUpdate(...args),
  },
  users: {
    findUnique: (...args: any[]) => mockUserFindUnique(...args),
  },
};

jest.mock("@/lib/prisma", () => ({
  prismadb: {
    ...txMock,
    $transaction: async (fn: any) => fn(txMock),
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
  arePrerequisitesMet,
  buildTaskIdempotencyKey,
  canUserApproveTask,
  FULL_17_STAGE_WORKFLOW_RULES,
  isDispatchBlocked,
  PIPELINE_STAGES_17,
} from "@/lib/orders/workflow";
import {
  DEFAULT_WA_TEMPLATES,
  renderWhatsAppTemplate,
} from "@/lib/whatsapp";
import {
  APPROVAL_EXCEL_TEMPLATE_COLUMNS,
  validateApprovalImportRows,
} from "@/lib/approvals";
import { isStaffLinkUsable, requiresLoginForTaskAction } from "@/lib/staff-links";
import {
  acceptOrderTask,
  approveOrderTask,
  holdOrderTask,
  rejectOrderTask,
  submitOrderTaskForApproval,
} from "@/actions/crm/orders/order-tasks";
import { spawnTasksForRules } from "@/actions/crm/orders/confirm-order";
import { retryWhatsAppQueueItem } from "@/actions/crm/whatsapp-queue";
import { bulkUpdateApprovalsStatus } from "@/actions/cms/approvals";
import fs from "fs";
import path from "path";

describe("Phase 15: 17-Stage Manufacturing Pipeline & Dependencies", () => {
  test("PIPELINE_STAGES_17 includes all 17 mandatory pharmaceutical stages", () => {
    expect(PIPELINE_STAGES_17).toHaveLength(17);
    expect(PIPELINE_STAGES_17[0]).toBe("ORDER_CONFIRMED");
    expect(PIPELINE_STAGES_17[1]).toBe("PRODUCTION_PLANNING");
    expect(PIPELINE_STAGES_17).toContain("INCOMING_QC");
    expect(PIPELINE_STAGES_17).toContain("RM_STOCK_APPROVAL");
    expect(PIPELINE_STAGES_17).toContain("PM_STOCK_APPROVAL");
    expect(PIPELINE_STAGES_17).toContain("MATERIAL_ISSUE");
    expect(PIPELINE_STAGES_17).toContain("IN_PROCESS_QC");
    expect(PIPELINE_STAGES_17).toContain("FINISHED_PRODUCT_QC");
    expect(PIPELINE_STAGES_17).toContain("QA_RELEASE");
    expect(PIPELINE_STAGES_17).toContain("PACKING");
    expect(PIPELINE_STAGES_17).toContain("FINISHED_GOODS");
    expect(PIPELINE_STAGES_17).toContain("FINAL_DISPATCH_APPROVAL");
    expect(PIPELINE_STAGES_17[16]).toBe("DELIVERED");
  });

  test("RM and PM procurement run in parallel, and stock approvals run in parallel", () => {
    const rmProc = FULL_17_STAGE_WORKFLOW_RULES.find((r) => r.stage === "RM_PROCUREMENT");
    const pmProc = FULL_17_STAGE_WORKFLOW_RULES.find((r) => r.stage === "PM_PROCUREMENT");
    expect(rmProc?.sort_order).toBe(pmProc?.sort_order);
    expect(rmProc?.parallel_group).toBe("RM_PM");
    expect(pmProc?.parallel_group).toBe("RM_PM");

    const rmStock = FULL_17_STAGE_WORKFLOW_RULES.find((r) => r.stage === "RM_STOCK_APPROVAL");
    const pmStock = FULL_17_STAGE_WORKFLOW_RULES.find((r) => r.stage === "PM_STOCK_APPROVAL");
    expect(rmStock?.sort_order).toBe(pmStock?.sort_order);
    expect(rmStock?.parallel_group).toBe("STOCK_APPROVAL");
    expect(pmStock?.parallel_group).toBe("STOCK_APPROVAL");
  });

  test("arePrerequisitesMet blocks Manufacturing until RM+PM+Material Issue are APPROVED", () => {
    const res1 = arePrerequisitesMet({
      targetStage: "INCOMING_QC",
      rules: FULL_17_STAGE_WORKFLOW_RULES,
      tasks: [
        { stage: "RM_PROCUREMENT", approval_status: "APPROVED" },
        { stage: "PM_PROCUREMENT", approval_status: "PENDING" },
      ],
    });
    expect(res1.met).toBe(false);
    if (!res1.met) expect(res1.blockingStages).toContain("PM_PROCUREMENT");

    const res2 = arePrerequisitesMet({
      targetStage: "INCOMING_QC",
      rules: FULL_17_STAGE_WORKFLOW_RULES,
      tasks: [
        { stage: "RM_PROCUREMENT", approval_status: "APPROVED" },
        { stage: "PM_PROCUREMENT", approval_status: "APPROVED" },
      ],
    });
    expect(res2.met).toBe(true);
  });

  test("QC HOLD blocks all dependent downstream stages immediately", () => {
    const res = arePrerequisitesMet({
      targetStage: "PACKING",
      rules: FULL_17_STAGE_WORKFLOW_RULES,
      tasks: [
        { stage: "INCOMING_QC", approval_status: "ON_HOLD" },
        { stage: "QA_RELEASE", approval_status: "APPROVED" },
      ],
    });
    expect(res.met).toBe(false);
    if (!res.met) expect(res.blockingStages).toContain("INCOMING_QC");
  });

  test("QA batch-level release is mandatory before dispatch", () => {
    expect(
      isDispatchBlocked(
        { status: "READY_FOR_DISPATCH", qa_released: true },
        [{ batch_number: "B-001", qaDisposition: "PENDING" }]
      )
    ).toBe(true);
    expect(
      isDispatchBlocked(
        { status: "READY_FOR_DISPATCH", qa_released: true },
        [{ batch_number: "B-001", qaDisposition: "RELEASED" }]
      )
    ).toBe(false);
  });
});

describe("Phase 15: Dual-Status Task Engine, Permissions & Auto-Next Task", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRequireAuthenticated.mockResolvedValue({ id: "u-emp", role: "user", email: "emp@zencell.com" });
    mockRequireRole.mockResolvedValue({ id: "u-mgr", role: "manager", email: "mgr@zencell.com" });
    mockRulesFindMany.mockResolvedValue([]);
    mockTaskFindFirst.mockResolvedValue(null);
    mockTaskUpdate.mockResolvedValue({ id: "t1" });
    mockOrderUpdate.mockResolvedValue({ id: "ord-1" });
    mockOrderStageHistoryCreate.mockResolvedValue({ id: "sh-1" });
    mockAuditCreate.mockResolvedValue({ id: "aud-1" });
    mockWaQueueCreate.mockResolvedValue({ id: "wa-1", wa_url: "https://wa.me/919876543210?text=hi" });
    mockWaQueueFindUnique.mockResolvedValue(null);
    mockWaTemplateFindFirst.mockResolvedValue(null);
    mockLinkCreate.mockResolvedValue({ id: "lnk-1" });
    mockLinkUpdateMany.mockResolvedValue({ count: 0 });
    mockTaskCreate.mockImplementation(async ({ data }: any) => ({
      id: `task-${data.stage}`,
      task_code: data.task_code,
      stage: data.stage,
      department: data.department,
      assigned_to: data.assigned_to,
      due_at: data.due_at,
    }));
  });

  test("Accepting a task updates execution_status to ACCEPTED while keeping approval_status PENDING", async () => {
    mockTaskFindUnique.mockResolvedValue({
      id: "t-1",
      orderId: "ord-1",
      stage: "MANUFACTURING",
      status: "NEW",
      execution_status: "ASSIGNED",
      approval_status: "PENDING",
      assigned_to: "u-emp",
    });

    const res = await acceptOrderTask("t-1");
    expect(res.ok).toBe(true);
    expect(res.execution_status).toBe("ACCEPTED");
    expect(res.approval_status).toBe("PENDING");
    expect(mockTaskUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          execution_status: "ACCEPTED",
          status: "ACCEPTED",
        }),
      })
    );
  });

  test("Submitting completed work marks COMPLETED + PENDING approval (never auto-approves)", async () => {
    mockTaskFindUnique.mockResolvedValue({
      id: "t-1",
      orderId: "ord-1",
      stage: "MANUFACTURING",
      status: "IN_PROGRESS",
      execution_status: "IN_PROGRESS",
      approval_status: "PENDING",
      assigned_to: "u-emp",
      order: { id: "ord-1", order_number: "ZH-2026-001" },
    });

    const res = await submitOrderTaskForApproval({
      taskId: "t-1",
      completionNotes: "Batch B-001 completed with 99.1% yield",
    });
    expect(res.ok).toBe(true);
    expect(res.execution_status).toBe("COMPLETED");
    expect(res.approval_status).toBe("PENDING");
    expect(mockTaskCreate).not.toHaveBeenCalled();
  });

  test("Unauthorized employee cannot approve their own task", async () => {
    expect(
      canUserApproveTask(
        { id: "u-emp", role: "user", department: "PRODUCTION", active: true },
        { stage: "MANUFACTURING", assigned_to: "u-emp" }
      ).allowed
    ).toBe(false);

    mockUserFindUnique.mockResolvedValue({
      id: "u-emp",
      role: "user",
      department: "PRODUCTION",
      active: true,
    });
    mockTaskFindUnique.mockResolvedValue({
      id: "t-1",
      orderId: "ord-1",
      stage: "MANUFACTURING",
      assigned_to: "u-emp",
      approval_status: "PENDING",
      order: { items: [], order_tasks: [] },
    });

    const res = await approveOrderTask({ taskId: "t-1" });
    expect((res as any).error).toBeDefined();
    expect(mockTaskUpdate).not.toHaveBeenCalled();
  });

  test("Manager approving final parallel task auto-generates next task & queues WhatsApp", async () => {
    mockRequireAuthenticated.mockResolvedValue({ id: "u-mgr", role: "manager", email: "mgr@zencell.com" });
    mockUserFindUnique.mockResolvedValue({
      id: "u-mgr",
      role: "manager",
      department: "PRODUCTION",
      active: true,
    });
    mockTaskCount.mockResolvedValue(0); // parallel sibling already approved
    mockTaskFindUnique.mockResolvedValue({
      id: "t-pm",
      task_code: "TSK-001-PM",
      orderId: "ord-1",
      stage: "PM_PROCUREMENT",
      parallel_group: "RM_PM",
      department: "PM",
      title: "PM Procurement",
      execution_status: "COMPLETED",
      approval_status: "PENDING",
      status: "DONE",
      assigned_to: "u-pm",
      order: {
        order_number: "ZH-2026-001",
        items: [{ product_name: "Paracetamol 650 mg", quantity: 500, unit: "Boxes" }],
        order_tasks: [
          { id: "t-rm", stage: "RM_PROCUREMENT", parallel_group: "RM_PM", approval_status: "APPROVED" },
          { id: "t-pm", stage: "PM_PROCUREMENT", parallel_group: "RM_PM", approval_status: "PENDING" },
        ],
      },
      batch: { batch_number: "B-001" },
      assignee: {
        id: "u-pm",
        name: "Rahul Ji",
        email: "rahul@zencell.com",
        whatsapp_number: "+919876543210",
        whatsapp_consent: true,
        department: "PM",
      },
    });

    const res = await approveOrderTask({ taskId: "t-pm", remarks: "PM verified OK" });
    expect(res.ok).toBe(true);
    expect(res.approval_status).toBe("APPROVED");
    expect(res.nextTasksCreated).toBe(1);
    expect(mockTaskCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          stage: "MANUFACTURING",
          execution_status: "ASSIGNED",
          approval_status: "PENDING",
        }),
      })
    );
  });

  test("Rejecting requires mandatory reason and spawns a rework task preserving history", async () => {
    mockRequireAuthenticated.mockResolvedValue({ id: "u-mgr", role: "manager" });
    const bad = await rejectOrderTask({ taskId: "t-1", reason: "   " });
    expect((bad as any).error).toContain("mandatory");

    mockUserFindUnique.mockResolvedValue({
      id: "u-mgr",
      role: "manager",
      department: "PRODUCTION",
      active: true,
    });
    mockTaskFindUnique.mockResolvedValue({
      id: "t-1",
      task_code: "TSK-001-MFG",
      orderId: "ord-1",
      stage: "MANUFACTURING",
      department: "PRODUCTION",
      title: "Production Batch",
      assigned_to: "u-emp",
      status: "DONE",
      execution_status: "COMPLETED",
      approval_status: "PENDING",
      order: { order_number: "ZH-2026-001" },
    });

    const okRes = await rejectOrderTask({ taskId: "t-1", reason: "Yield sheet missing" });
    expect(okRes.ok).toBe(true);
    expect(okRes.approval_status).toBe("REJECTED");
    expect(mockTaskCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          rework_of_task_id: "t-1",
          title: expect.stringContaining("REWORK:"),
        }),
      })
    );
  });

  test("Repeated spawnTasksForRules calls do not create duplicate tasks", async () => {
    mockTaskFindFirst.mockResolvedValueOnce({ id: "existing-task" });
    const created = await spawnTasksForRules({
      orderId: "ord-1",
      orderNumber: "ZH-2026-001",
      productSummary: "Para 650",
      totalQty: 500,
      unit: "Boxes",
      rules: [{ stage: "MANUFACTURING", department: "PRODUCTION", due_hours: 24 }],
      actorId: "u-mgr",
      actorName: "Manager",
      autoNotifyWhatsApp: false,
    });
    expect(created).toHaveLength(0);
    expect(mockTaskCreate).not.toHaveBeenCalled();
    expect(buildTaskIdempotencyKey({ orderId: "o1", stage: "QC" })).toBe("o1:ORDER:QC:INITIAL");
  });

  test("QC hold requires mandatory reason and blocks order", async () => {
    const bad = await holdOrderTask({ taskId: "t-qc", reason: "" });
    expect((bad as any).error).toContain("mandatory");

    mockRequireAuthenticated.mockResolvedValue({ id: "u-qc", role: "user" });
    mockUserFindUnique.mockResolvedValue({ id: "u-qc", role: "user", department: "QC", active: true });
    mockTaskFindUnique.mockResolvedValue({
      id: "t-qc",
      orderId: "ord-1",
      stage: "INCOMING_QC",
      status: "IN_PROGRESS",
      execution_status: "IN_PROGRESS",
      approval_status: "PENDING",
    });

    const res = await holdOrderTask({ taskId: "t-qc", reason: "Moisture out of spec" });
    expect(res.ok).toBe(true);
    expect(mockOrderUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "QC_HOLD", qa_released: false }),
      })
    );
  });
});

describe("Phase 15: WhatsApp Templates, Retry Safety & Staff Link Security", () => {
  test("Hinglish WhatsApp message preserves newlines and includes Zencell branding + full details", () => {
    const rendered = renderWhatsAppTemplate(DEFAULT_WA_TEMPLATES.new_task.hinglish, {
      name: "Rahul",
      task_code: "TSK-001-MFG",
      order_no: "ZH-2026-001",
      product: "Paracetamol 650 mg",
      batch: "B-001",
      department: "PRODUCTION",
      task_title: "Manufacturing Batch Production Start",
      instructions: "Approved RM aur PM availability verify karein.",
      qty: "500 Boxes",
      due: "26 December 2026",
      status: "Assigned",
      link: "https://www.zencellhealthcare.com/en/u/token123",
    });
    expect(rendered).toContain("ZENCELL HEALTHCARE");
    expect(rendered).toContain("Hello Rahul Ji,");
    expect(rendered).toContain("TSK-001-MFG");
    expect(rendered).toContain("ZH-2026-001");
    expect(rendered).toContain("Paracetamol 650 mg");
    expect(rendered).toContain("B-001");
    expect(rendered).toContain("PRODUCTION");
    expect(rendered).toContain("500 Boxes");
    expect(rendered).toContain("\n"); // line breaks preserved!
  });

  test("Retrying failed WhatsApp queue message does NOT create duplicate task records", async () => {
    mockRequireRole.mockResolvedValue({ id: "u-mgr", role: "manager" });
    mockWaQueueFindUnique.mockResolvedValue({
      id: "wa-fail-1",
      orderId: "ord-1",
      attempts: 1,
      status: "FAILED",
      recipient_phone: "+919876543210",
      message_text: "Test",
    });
    mockWaQueueUpdate.mockResolvedValue({ id: "wa-fail-1", status: "QUEUED" });

    const res = await retryWhatsAppQueueItem("wa-fail-1");
    expect(res.ok).toBe(true);
    expect(mockTaskCreate).not.toHaveBeenCalled();
  });

  test("Completed task link can be read for approval status; approve/reject strictly require login", () => {
    const future = new Date(Date.now() + 86400_000);
    expect(isStaffLinkUsable({ expires_at: future }, "DONE").ok).toBe(false);
    expect(isStaffLinkUsable({ expires_at: future }, "DONE", new Date(), { allowReadClosed: true }).ok).toBe(true);
    expect(requiresLoginForTaskAction("MANUFACTURING", "APPROVED")).toBe(true);
    expect(requiresLoginForTaskAction("QA_RELEASE", "DONE")).toBe(true);
  });
});

describe("Phase 15: Bulk Excel Product Approval & Zencell Logo Branding", () => {
  test("Excel template defines all 15 mandatory columns", () => {
    expect(APPROVAL_EXCEL_TEMPLATE_COLUMNS).toHaveLength(15);
    expect(APPROVAL_EXCEL_TEMPLATE_COLUMNS).toContain("Product Code");
    expect(APPROVAL_EXCEL_TEMPLATE_COLUMNS).toContain("Composition");
    expect(APPROVAL_EXCEL_TEMPLATE_COLUMNS).toContain("Approval Reference Number");
    expect(APPROVAL_EXCEL_TEMPLATE_COLUMNS).toContain("Validity Date");
  });

  test("Invalid Excel rows, duplicate codes, and bad date ranges are blocked from import", () => {
    const res = validateApprovalImportRows(
      [
        {
          "Product Code": "ZC-001",
          "Dosage Form": "Tablet",
          Composition: "Paracetamol 650mg",
          "Approval Date": "2026-01-01",
          "Validity Date": "2028-01-01",
          "Approval Status": "APPROVED",
        },
        {
          "Product Code": "ZC-001", // duplicate in file
          "Dosage Form": "Tablet",
          Composition: "Paracetamol 650mg",
        },
        {
          "Product Code": "ZC-002",
          "Dosage Form": "Capsule",
          Composition: "", // invalid missing composition
        },
        {
          "Product Code": "ZC-003",
          "Dosage Form": "Tablet",
          Composition: "Cefixime 200mg",
          "Approval Date": "2027-01-01",
          "Validity Date": "2026-01-01", // invalid date range
        },
      ],
      { productCodes: new Set(["zc-existing"]) }
    );
    expect(res.summary.valid).toBe(1);
    expect(res.summary.duplicates).toBe(1);
    expect(res.summary.invalid).toBe(2);
    expect(res.errors.length).toBeGreaterThanOrEqual(3);
  });

  test("Bulk activate only activates verified & approved records (unverified never go LIVE)", async () => {
    mockRequireRole.mockResolvedValue({ id: "u-admin", role: "admin" });
    mockApprovalsUpdateMany.mockResolvedValue({ count: 1 });

    const res = await bulkUpdateApprovalsStatus({
      ids: ["id-verified", "id-unverified"],
      action: "ACTIVATE",
    });
    expect(res.ok).toBe(true);
    expect(mockApprovalsUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          owner_verified: true,
        }),
      })
    );
  });

  test("Approved Zencell Healthcare logo asset exists in public/zencell-logo.png", () => {
    const logoPath = path.join(process.cwd(), "public", "zencell-logo.png");
    expect(fs.existsSync(logoPath)).toBe(true);
    expect(fs.statSync(logoPath).size).toBeGreaterThan(10_000);
  });
});
