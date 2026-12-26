jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("@/lib/audit-log", () => ({ writeAuditLog: jest.fn() }));

const mockRequireAuthenticated = jest.fn();
jest.mock("@/lib/authz", () => ({
  requireAuthenticated: (...args: unknown[]) => mockRequireAuthenticated(...args),
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
}));

const mockOrderFindUnique = jest.fn();
const mockDispatchCreate = jest.fn();
const mockOrderUpdate = jest.fn();
const mockUserFindUnique = jest.fn();

jest.mock("@/lib/prisma", () => ({
  prismadb: {
    users: { findUnique: (...args: unknown[]) => mockUserFindUnique(...args) },
    crm_Orders: {
      findUnique: (...args: unknown[]) => mockOrderFindUnique(...args),
      update: (...args: unknown[]) => mockOrderUpdate(...args),
    },
    crm_Dispatches: {
      create: (...args: unknown[]) => mockDispatchCreate(...args),
    },
    crm_OrderTasks: { updateMany: jest.fn() },
  },
}));

import {
  checkOrderBatchesForDispatch,
  isBatchReleasedForFgOrDispatch,
  validateQaDispositionRequest,
} from "@/lib/erp/quality-gates";
import { isDispatchBlocked } from "@/lib/orders/workflow";
import { createDispatchForOrder } from "@/actions/crm/orders/qa-and-dispatch";

describe("Phase 8: QC/QA Disposition & Dispatch Bypass Protection", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRequireAuthenticated.mockResolvedValue({ id: "disp-user-1", role: "user" });
    mockUserFindUnique.mockResolvedValue({ role: "user", department: "DISPATCH", active: true });
  });

  test("only RELEASED batches pass the FG/dispatch gate", () => {
    expect(isBatchReleasedForFgOrDispatch({ qaDisposition: "RELEASED" })).toBe(true);
    expect(isBatchReleasedForFgOrDispatch({ qaDisposition: "PENDING" })).toBe(false);
    expect(isBatchReleasedForFgOrDispatch({ qaDisposition: "HOLD" })).toBe(false);
    expect(isBatchReleasedForFgOrDispatch({ qaDisposition: "REJECTED" })).toBe(false);
  });

  test("order-level qa_released cannot bypass unreleased or rejected batches", () => {
    const order = { status: "READY_FOR_DISPATCH", qa_released: true };
    expect(
      isDispatchBlocked(order, [{ batch_number: "TEST-B1", qaDisposition: "PENDING" }])
    ).toBe(true);
    expect(
      isDispatchBlocked(order, [{ batch_number: "TEST-B2", qaDisposition: "HOLD" }])
    ).toBe(true);
    expect(
      isDispatchBlocked(order, [{ batch_number: "TEST-B3", qaDisposition: "REJECTED" }])
    ).toBe(true);
    expect(
      isDispatchBlocked(order, [{ batch_number: "TEST-B4", qaDisposition: "RELEASED" }])
    ).toBe(false);

    const check = checkOrderBatchesForDispatch([
      { batch_number: "TEST-B1", qaDisposition: "RELEASED" },
      { batch_number: "TEST-B2", qaDisposition: "REJECTED" },
    ]);
    expect(check.allowed).toBe(false);
    if (!check.allowed) {
      expect(check.reason).toMatch(/TEST-B2.*REJECTED/);
    }
  });

  test("direct createDispatchForOrder call rejects orders with unreleased or rejected batches even when qa_released=true", async () => {
    mockOrderFindUnique.mockResolvedValue({
      id: "ord-1",
      order_number: "SO-2026-0001",
      status: "READY_FOR_DISPATCH",
      qa_released: true,
      manufacturing_batches: [
        { id: "b1", batch_number: "TEST-PEND-01", qaDisposition: "PENDING" },
      ],
    });

    const pendingRes = await createDispatchForOrder({ orderId: "ord-1" });
    expect(pendingRes.error).toMatch(/TEST-PEND-01.*PENDING/);
    expect(mockDispatchCreate).not.toHaveBeenCalled();

    mockOrderFindUnique.mockResolvedValue({
      id: "ord-1",
      order_number: "SO-2026-0001",
      status: "READY_FOR_DISPATCH",
      qa_released: true,
      manufacturing_batches: [
        { id: "b2", batch_number: "TEST-REJ-01", qaDisposition: "REJECTED" },
      ],
    });

    const rejectedRes = await createDispatchForOrder({ orderId: "ord-1" });
    expect(rejectedRes.error).toMatch(/TEST-REJ-01.*REJECTED/);
    expect(mockDispatchCreate).not.toHaveBeenCalled();
  });

  test("QA disposition requires active named QA department user and non-empty remarks", () => {
    expect(
      validateQaDispositionRequest({
        decision: "RELEASED",
        remarks: "Approved",
        actorId: "admin-1",
        actorDepartment: "PRODUCTION",
        actorActive: true,
      }).ok
    ).toBe(false);
    expect(
      validateQaDispositionRequest({
        decision: "RELEASED",
        remarks: "   ",
        actorId: "qa-1",
        actorDepartment: "QA",
        actorActive: true,
      }).ok
    ).toBe(false);
    expect(
      validateQaDispositionRequest({
        decision: "RELEASED",
        remarks: "All tests passed per CoA",
        actorId: "qa-1",
        actorDepartment: "QA",
        actorActive: true,
      }).ok
    ).toBe(true);
  });
});
