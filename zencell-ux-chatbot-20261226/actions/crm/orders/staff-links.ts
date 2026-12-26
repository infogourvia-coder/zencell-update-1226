"use server";

import { prismadb } from "@/lib/prisma";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { generateStaffUpdateToken } from "@/lib/staff-links";
import { revalidateOrderWorkflowPaths } from "@/lib/orders/task-revalidate";

/**
 * Server-internal helper used by automated task assignment & next-task generation.
 * Never exposed to unauthenticated clients.
 */
export async function createTaskUpdateLinkInternal(
  taskId: string,
  createdBy: string | null,
  locale: "en" | "hi" = "en",
  tx?: any
): Promise<{ ok: true; token: string; url: string; expiresAt: string } | { ok: false; error: string }> {
  const db = tx ?? (prismadb as any);
  if (!db.crm_TaskUpdateLinks?.create) {
    return { ok: false, error: "Task update links table not available." };
  }

  const now = new Date();
  await db.crm_TaskUpdateLinks.updateMany({
    where: { taskId, revoked_at: null },
    data: { revoked_at: now },
  });

  const { token, tokenHash, expiresAt } = generateStaffUpdateToken();
  await db.crm_TaskUpdateLinks.create({
    data: {
      taskId,
      token_hash: tokenHash,
      expires_at: expiresAt,
      created_by: createdBy,
    },
  });

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://www.zencellhealthcare.com").replace(/\/$/, "");
  const url = `${baseUrl}/${locale}/u/${token}`;
  return { ok: true, token, url, expiresAt: expiresAt.toISOString() };
}

/**
 * Generates (or regenerates) a 7-day staff update link for one task.
 * Revokes any prior active link for that task and stores ONLY the SHA-256 hash.
 */
export async function generateTaskUpdateLink(taskId: string) {
  let actor;
  try {
    actor = await requireRole(["admin", "manager"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  if (!taskId) return { error: "Task ID is required" };

  try {
    const db = prismadb as any;
    const task = await db.crm_OrderTasks.findUnique({
      where: { id: taskId },
      select: { id: true, orderId: true, status: true },
    });
    if (!task) return { error: "Task not found" };

    const res = await createTaskUpdateLinkInternal(taskId, actor.id, "en");
    if (!res.ok) return { error: res.error };

    revalidateOrderWorkflowPaths(task.orderId);
    return { ok: true, token: res.token, url: res.url, expiresAt: res.expiresAt };
  } catch (err) {
    console.error("[GENERATE_TASK_UPDATE_LINK]", err);
    return { error: "Failed to generate staff link (ensure migrations are applied)." };
  }
}

export async function revokeTaskUpdateLinks(taskId: string) {
  try {
    await requireRole(["admin", "manager"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  try {
    const db = prismadb as any;
    await db.crm_TaskUpdateLinks.updateMany({
      where: { taskId, revoked_at: null },
      data: { revoked_at: new Date() },
    });
    revalidateOrderWorkflowPaths();
    return { ok: true };
  } catch (err) {
    console.error("[REVOKE_TASK_LINKS]", err);
    return { error: "Failed to revoke links." };
  }
}
