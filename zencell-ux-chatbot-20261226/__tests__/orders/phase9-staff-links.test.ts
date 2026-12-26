jest.mock("server-only", () => ({}), { virtual: true });

const mockLinkFindUnique = jest.fn();
const mockLinkUpdate = jest.fn();
const mockLinkUpdateMany = jest.fn();
const mockLinkCreate = jest.fn();
const mockTaskFindUnique = jest.fn();
const mockTaskUpdate = jest.fn();
const mockTaskCount = jest.fn();
const mockOrderUpdate = jest.fn();
const mockRequireRole = jest.fn();

jest.mock("@/lib/prisma", () => ({
  prismadb: {
    crm_TaskUpdateLinks: {
      findUnique: (...args: any[]) => mockLinkFindUnique(...args),
      update: (...args: any[]) => mockLinkUpdate(...args),
      updateMany: (...args: any[]) => mockLinkUpdateMany(...args),
      create: (...args: any[]) => mockLinkCreate(...args),
    },
    crm_OrderTasks: {
      findUnique: (...args: any[]) => mockTaskFindUnique(...args),
      update: (...args: any[]) => mockTaskUpdate(...args),
      count: (...args: any[]) => mockTaskCount(...args),
    },
    crm_Orders: {
      update: (...args: any[]) => mockOrderUpdate(...args),
    },
    crm_OrderWorkflowRules: {
      findMany: jest.fn().mockResolvedValue([]),
    },
  },
}));

jest.mock("@/lib/authz", () => ({
  requireRole: (...args: any[]) => mockRequireRole(...args),
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
}));

jest.mock("@/actions/crm/orders/confirm-order", () => ({
  spawnTasksForRules: jest.fn().mockResolvedValue([]),
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

import {
  generateStaffUpdateToken,
  hashStaffUpdateToken,
  isStaffLinkUsable,
  requiresLoginForTaskAction,
} from "@/lib/staff-links";
import { POST as staffLinkPost } from "@/app/api/public/u/[token]/route";
import { generateTaskUpdateLink } from "@/actions/crm/orders/staff-links";

describe("Phase 9: staff update links", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRequireRole.mockResolvedValue({ id: "u-mgr", role: "manager" });
    mockTaskUpdate.mockResolvedValue({ id: "t1" });
    mockLinkUpdate.mockResolvedValue({ id: "l1" });
    mockLinkUpdateMany.mockResolvedValue({ count: 0 });
    mockLinkCreate.mockResolvedValue({ id: "l1" });
    mockTaskCount.mockResolvedValue(0);
    mockOrderUpdate.mockResolvedValue({ id: "o1" });
  });

  test("generateStaffUpdateToken stores only SHA-256 hash and expires in 7 days", () => {
    const { token, tokenHash, expiresAt } = generateStaffUpdateToken();
    expect(token.length).toBeGreaterThanOrEqual(40);
    expect(tokenHash).not.toBe(token);
    expect(hashStaffUpdateToken(token)).toBe(tokenHash);
    const diffDays = (expiresAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000);
    expect(diffDays).toBeGreaterThan(6.9);
    expect(diffDays).toBeLessThan(7.1);
  });

  test("isStaffLinkUsable enforces revoked, expired, and closed checks", () => {
    const future = new Date(Date.now() + 60_000);
    const past = new Date(Date.now() - 60_000);
    expect(isStaffLinkUsable({ expires_at: future }, "NEW")).toEqual({ ok: true });
    expect(isStaffLinkUsable({ expires_at: future, revoked_at: new Date() }, "NEW")).toEqual({
      ok: false,
      reason: "revoked",
    });
    expect(isStaffLinkUsable({ expires_at: past }, "NEW")).toEqual({
      ok: false,
      reason: "expired",
    });
    expect(isStaffLinkUsable({ expires_at: future }, "DONE")).toEqual({
      ok: false,
      reason: "closed",
    });
  });

  test("QA release requires login, not a link", async () => {
    expect(requiresLoginForTaskAction("QA_RELEASE", "DONE")).toBe(true);
    expect(requiresLoginForTaskAction("MANUFACTURING", "DONE")).toBe(false);

    const token = "a".repeat(40);
    mockLinkFindUnique.mockResolvedValue({
      id: "l1",
      expires_at: new Date(Date.now() + 60_000),
      revoked_at: null,
      task: {
        id: "t-qa",
        orderId: "o1",
        stage: "QA_RELEASE",
        status: "NEW",
        order: { order_number: "PO-1", items: [] },
      },
    });

    const req = new Request(`https://www.zencellhealthcare.com/api/public/u/${token}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.9.0.1" },
      body: JSON.stringify({ action: "DONE" }),
    });
    const res = await staffLinkPost(req, { params: Promise.resolve({ token }) });
    expect(res.status).toBe(403);
    expect(mockTaskUpdate).not.toHaveBeenCalled();
  });

  test("generateTaskUpdateLink revokes prior link and saves hash only", async () => {
    mockTaskFindUnique.mockResolvedValue({ id: "t1", orderId: "o1", status: "NEW" });
    const res = await generateTaskUpdateLink("t1");
    expect(res.ok).toBe(true);
    expect(mockLinkUpdateMany).toHaveBeenCalled();
    expect(mockLinkCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          taskId: "t1",
          token_hash: hashStaffUpdateToken(res.token!),
        }),
      })
    );
  });

  test("POST DONE on non-QA task updates task and revokes link", async () => {
    const token = "b".repeat(40);
    mockLinkFindUnique.mockResolvedValue({
      id: "l2",
      expires_at: new Date(Date.now() + 60_000),
      revoked_at: null,
      task: {
        id: "t-mfg",
        orderId: "o1",
        stage: "MANUFACTURING",
        parallel_group: null,
        status: "IN_PROGRESS",
        order: { order_number: "PO-1", items: [] },
      },
    });

    const req = new Request(`https://www.zencellhealthcare.com/api/public/u/${token}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.9.0.2" },
      body: JSON.stringify({ action: "DONE", note: "Finished batch" }),
    });
    const res = await staffLinkPost(req, { params: Promise.resolve({ token }) });
    expect(res.status).toBe(200);
    expect(mockLinkUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ revoked_at: expect.any(Date) }),
      })
    );
  });
});
