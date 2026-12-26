"use server";

import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { requireAuthenticated, requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { serializeDecimalsList } from "@/lib/serialize-decimals";
import { isMissingSchemaError } from "@/lib/prisma-errors";
import {
  arePrerequisitesMet,
  buildTaskIdempotencyKey,
  canUserApproveTask,
  canUserHoldOrRejectTask,
  canUserReleaseQa,
  deriveApprovalStatus,
  deriveExecutionStatus,
  getNextRulesAfterStage,
  isQaStage,
  isQcStage,
  orderStatusFromStage,
  STAGE_INSTRUCTIONS,
  STAGE_LABELS,
  syncLegacyTaskStatus,
} from "@/lib/orders/workflow";
import { runInTransaction } from "@/lib/prisma-tx";
import { revalidateOrderWorkflowPaths } from "@/lib/orders/task-revalidate";
import { getWorkflowRulesWithFallback } from "./workflow-rules";
import { spawnTasksForRules } from "./confirm-order";
import { autoQueueWhatsAppForTask } from "@/actions/crm/whatsapp-queue";

const taskStatusSchema = z.enum(["ACCEPTED", "IN_PROGRESS", "BLOCKED", "DONE"]);

function actorLabel(role: string | null | undefined, department?: string | null): string {
  if (role === "admin") return "Admin";
  if (role === "manager") return "Manager";
  if (department) return department;
  return "Staff";
}

function makeReworkTaskCode(parentCode: string | null | undefined, orderNumber: string): string {
  const base = parentCode || `TSK-${orderNumber.slice(-6).toUpperCase()}`;
  const suffix = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `${base}-RW${suffix}`;
}

export async function getMyOrderTasksToday() {
  const actor = await requireAuthenticated();
  const isPrivileged = actor.role === "admin" || actor.role === "manager";

  try {
    const db = prismadb as any;
    if (!db.crm_OrderTasks?.findMany) {
      return { data: [], migrationRequired: true as const };
    }

    const dbUser = await prismadb.users.findUnique({
      where: { id: actor.id },
      select: { department: true, role: true },
    });
    const dept = dbUser?.department ?? null;

    const where: Record<string, unknown> = isPrivileged
      ? {}
      : {
          OR: [
            { assigned_to: actor.id },
            { backup_assignee_id: actor.id },
            { approver_id: actor.id },
            ...(dept ? [{ department: dept }] : []),
          ],
        };

    const rows = await db.crm_OrderTasks.findMany({
      where,
      orderBy: [{ status: "asc" }, { due_at: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        task_code: true,
        orderId: true,
        batchId: true,
        order_number_snapshot: true,
        batch_number_snapshot: true,
        stage: true,
        material_kind: true,
        department: true,
        title: true,
        instructions: true,
        product_summary: true,
        quantity: true,
        unit: true,
        priority: true,
        status: true,
        execution_status: true,
        approval_status: true,
        assigned_to: true,
        backup_assignee_id: true,
        approver_id: true,
        approved_by: true,
        approved_at: true,
        approval_remarks: true,
        rejection_reason: true,
        hold_reason: true,
        completion_notes: true,
        evidence_notes: true,
        rework_of_task_id: true,
        due_at: true,
        started_at: true,
        completed_at: true,
        blocked_reason: true,
        file_key: true,
        file_name: true,
        createdAt: true,
        // Intentionally NO customer name, prices, or commercial fields for shop-floor tasks.
        order: {
          select: {
            id: true,
            order_number: true,
            status: true,
            current_stage: true,
            qa_released: true,
          },
        },
        batch: {
          select: { id: true, batch_number: true },
        },
        assignee: { select: { id: true, name: true, email: true } },
      },
      take: 200,
    });

    const enriched = rows.map((r: any) => ({
      ...r,
      execution_status: deriveExecutionStatus(r),
      approval_status: deriveApprovalStatus(r),
      can_approve: canUserApproveTask(
        { id: actor.id, role: dbUser?.role ?? actor.role, department: dept, active: true },
        r
      ).allowed,
    }));

    return { data: serializeDecimalsList(enriched), migrationRequired: false as const };
  } catch (err) {
    if (isMissingSchemaError(err)) {
      return { data: [], migrationRequired: true as const };
    }
    console.error("[GET_MY_ORDER_TASKS_TODAY]", err);
    throw err;
  }
}

/**
 * Employee accepts an assigned task.
 * Strictly updates execution_status -> ACCEPTED while keeping approval_status -> PENDING.
 * Acceptance is NEVER confused with approval.
 */
export async function acceptOrderTask(taskId: string, note?: string | null) {
  return executeEmployeeTaskTransition({
    taskId,
    executionStatus: "ACCEPTED",
    note: note ?? null,
  });
}

/**
 * Employee starts work on a task.
 */
export async function startOrderTask(taskId: string, note?: string | null) {
  return executeEmployeeTaskTransition({
    taskId,
    executionStatus: "IN_PROGRESS",
    note: note ?? null,
  });
}

/**
 * Employee marks work COMPLETED and submits it for authorized approval.
 * Does NOT auto-approve or auto-advance workflow!
 */
export async function submitOrderTaskForApproval(raw: {
  taskId: string;
  completionNotes?: string | null;
  evidenceNotes?: string | null;
  fileKey?: string | null;
  fileName?: string | null;
}) {
  let actor;
  try {
    actor = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    throw e;
  }

  try {
    const db = prismadb as any;
    const task = await db.crm_OrderTasks.findUnique({
      where: { id: raw.taskId },
      include: { order: { select: { id: true, order_number: true } } },
    });
    if (!task) return { error: "Task not found" };

    const isAllowed =
      actor.role === "admin" ||
      actor.role === "manager" ||
      task.assigned_to === actor.id ||
      task.backup_assignee_id === actor.id;
    if (!isAllowed) return { error: "Forbidden" };

    const currentExec = deriveExecutionStatus(task);
    const currentApproval = deriveApprovalStatus(task);
    if (currentApproval === "APPROVED") {
      return { error: "This task is already approved." };
    }
    if (currentApproval === "ON_HOLD") {
      return { error: "This task is ON HOLD and cannot be submitted until released." };
    }

    const now = new Date();
    const completionNotes = raw.completionNotes?.trim() || null;
    const evidenceNotes = raw.evidenceNotes?.trim() || null;

    await runInTransaction(async (tx) => {
      await tx.crm_OrderTasks.update({
        where: { id: task.id },
        data: {
          execution_status: "COMPLETED",
          approval_status: "PENDING",
          status: "DONE",
          completed_at: now,
          blocked_reason: null,
          completion_notes: completionNotes ?? task.completion_notes,
          evidence_notes: evidenceNotes ?? task.evidence_notes,
          ...(raw.fileKey ? { file_key: raw.fileKey, file_name: raw.fileName || "evidence" } : {}),
          updatedBy: actor.id,
          history: {
            create: {
              actor_id: actor.id,
              actor_name: actorLabel(actor.role),
              action: "submitted_for_approval",
              from_status: task.status,
              to_status: "DONE",
              from_execution_status: currentExec,
              to_execution_status: "COMPLETED",
              from_approval_status: currentApproval,
              to_approval_status: "PENDING",
              note: completionNotes || evidenceNotes || "Work completed and submitted for approval.",
            },
          },
        },
      });
    });

    await writeAuditLog({
      entityType: "order_task",
      entityId: task.id,
      action: "updated",
      changes: [
        { field: "execution_status", old: currentExec, new: "COMPLETED" },
        { field: "approval_status", old: currentApproval, new: "PENDING" },
      ],
      userId: actor.id,
    });

    // Notify approver (or manager) via WhatsApp queue if configured
    if (task.approver_id) {
      await autoQueueWhatsAppForTask({
        taskId: task.id,
        event: "approval_required",
        actorId: actor.id,
        recipientUserId: task.approver_id,
        locale: "hinglish",
        idempotencyKey: `wa:approval_required:${task.id}:${now.toISOString().slice(0, 13)}`,
      }).catch(() => undefined);
    }

    revalidateOrderWorkflowPaths(task.orderId);
    return {
      ok: true,
      execution_status: "COMPLETED",
      approval_status: "PENDING",
    };
  } catch (err) {
    console.error("[SUBMIT_ORDER_TASK_FOR_APPROVAL]", err);
    return { error: "Failed to submit task for approval" };
  }
}

async function executeEmployeeTaskTransition(params: {
  taskId: string;
  executionStatus: "ACCEPTED" | "IN_PROGRESS";
  note: string | null;
}) {
  let actor;
  try {
    actor = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    throw e;
  }

  try {
    const db = prismadb as any;
    const task = await db.crm_OrderTasks.findUnique({ where: { id: params.taskId } });
    if (!task) return { error: "Task not found" };

    const isAllowed =
      actor.role === "admin" ||
      actor.role === "manager" ||
      task.assigned_to === actor.id ||
      task.backup_assignee_id === actor.id;
    if (!isAllowed) return { error: "Forbidden" };

    const currentExec = deriveExecutionStatus(task);
    const currentApproval = deriveApprovalStatus(task);
    if (currentApproval === "APPROVED") {
      return { error: "This task is already approved." };
    }
    if (currentApproval === "ON_HOLD") {
      return { error: "This task is ON HOLD and cannot be started until released." };
    }

    const now = new Date();
    const legacyStatus = syncLegacyTaskStatus(params.executionStatus, currentApproval);

    await runInTransaction(async (tx) => {
      await tx.crm_OrderTasks.update({
        where: { id: task.id },
        data: {
          execution_status: params.executionStatus,
          status: legacyStatus,
          ...(params.executionStatus === "IN_PROGRESS" && !task.started_at ? { started_at: now } : {}),
          updatedBy: actor.id,
          history: {
            create: {
              actor_id: actor.id,
              actor_name: actorLabel(actor.role),
              action: params.executionStatus === "ACCEPTED" ? "accepted" : "started",
              from_status: task.status,
              to_status: legacyStatus,
              from_execution_status: currentExec,
              to_execution_status: params.executionStatus,
              from_approval_status: currentApproval,
              to_approval_status: currentApproval,
              note: params.note,
            },
          },
        },
      });
    });

    await writeAuditLog({
      entityType: "order_task",
      entityId: task.id,
      action: "updated",
      changes: [{ field: "execution_status", old: currentExec, new: params.executionStatus }],
      userId: actor.id,
    });

    revalidateOrderWorkflowPaths(task.orderId);
    return {
      ok: true,
      execution_status: params.executionStatus,
      approval_status: currentApproval,
    };
  } catch (err) {
    console.error("[EMPLOYEE_TASK_TRANSITION]", err);
    return { error: "Failed to update task status" };
  }
}

/**
 * Authorized manager/department approver APPROVES a task.
 * - Strictly enforces role + department permissions on the server.
 * - Prevents self-approval by normal assigned employees.
 * - Verifies all prerequisite stages are APPROVED.
 * - Runs inside a Prisma transaction.
 * - Automatically spawns the next eligible workflow task(s) & queues WhatsApp notifications.
 */
export async function approveOrderTask(raw: { taskId: string; remarks?: string | null }) {
  let actor;
  try {
    actor = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    throw e;
  }

  try {
    const db = prismadb as any;
    const dbUser = await prismadb.users.findUnique({
      where: { id: actor.id },
      select: { id: true, role: true, department: true, active: true },
    });
    const subject = {
      id: actor.id,
      role: dbUser?.role ?? actor.role,
      department: dbUser?.department ?? null,
      active: dbUser?.active ?? true,
    };

    const task = await db.crm_OrderTasks.findUnique({
      where: { id: raw.taskId },
      include: {
        order: {
          include: {
            items: { select: { product_name: true, quantity: true, unit: true } },
            order_tasks: {
              select: { id: true, stage: true, parallel_group: true, status: true, approval_status: true },
            },
          },
        },
      },
    });
    if (!task) return { error: "Task not found" };

    const authCheck = canUserApproveTask(subject, task);
    if (!authCheck.allowed) {
      return { error: authCheck.reason };
    }

    const currentExec = deriveExecutionStatus(task);
    const currentApproval = deriveApprovalStatus(task);
    if (currentApproval === "APPROVED") {
      return { ok: true, alreadyApproved: true, nextTasksCreated: 0 };
    }

    const rules = await getWorkflowRulesWithFallback();

    // Prevent skipping mandatory prerequisite stages
    const prereq = arePrerequisitesMet({
      targetStage: task.stage,
      rules,
      tasks: task.order?.order_tasks ?? [],
    });
    if (!prereq.met) {
      return { error: prereq.reason };
    }

    const now = new Date();
    const remarks = raw.remarks?.trim() || "Approved";
    const nameLabel = actorLabel(subject.role, subject.department);

    const txResult = await runInTransaction(async (tx) => {
      await tx.crm_OrderTasks.update({
        where: { id: task.id },
        data: {
          execution_status: "COMPLETED",
          approval_status: "APPROVED",
          status: "DONE",
          completed_at: task.completed_at ?? now,
          approved_by: actor.id,
          approved_at: now,
          approval_remarks: remarks,
          blocked_reason: null,
          hold_reason: null,
          updatedBy: actor.id,
          history: {
            create: {
              actor_id: actor.id,
              actor_name: nameLabel,
              action: "approved",
              from_status: task.status,
              to_status: "DONE",
              from_execution_status: currentExec,
              to_execution_status: "COMPLETED",
              from_approval_status: currentApproval,
              to_approval_status: "APPROVED",
              note: remarks,
            },
          },
        },
      });

      // Record stage approval in order stage history
      await tx.crm_OrderStageHistory.create({
        data: {
          orderId: task.orderId,
          batchId: task.batchId ?? null,
          taskId: task.id,
          stage: task.stage,
          status: "COMPLETED",
          approval_status: "APPROVED",
          notes: `Approved by ${nameLabel}: ${remarks}`,
          changed_by: actor.id,
          changed_at: now,
        },
      });

      // Special QA release sync on order
      if (isQaStage(task.stage) && task.stage === "QA_RELEASE") {
        await tx.crm_Orders.update({
          where: { id: task.orderId },
          data: {
            qa_released: true,
            qa_released_at: now,
            qa_released_by: actor.id,
            qc_hold_reason: null,
            updatedBy: actor.id,
          },
        });
      }

      // Check whether parallel sibling group is fully APPROVED
      let groupComplete = true;
      if (task.parallel_group) {
        const siblingsPending = await tx.crm_OrderTasks.count({
          where: {
            orderId: task.orderId,
            parallel_group: task.parallel_group,
            id: { not: task.id },
            approval_status: { not: "APPROVED" },
          },
        });
        groupComplete = siblingsPending === 0;
      }

      let spawned: any[] = [];
      if (groupComplete) {
        const nextRules = getNextRulesAfterStage(task.stage, rules);
        if (nextRules.length > 0) {
          const nextStage = nextRules[0].stage;
          const productSummary =
            task.order?.items?.length > 0
              ? task.order.items
                  .map((i: any) => `${i.product_name} (${Number(i.quantity)}${i.unit ? ` ${i.unit}` : ""})`)
                  .join(", ")
              : task.product_summary ?? null;

          await tx.crm_Orders.update({
            where: { id: task.orderId },
            data: {
              current_stage: nextStage,
              stage_entered_at: now,
              status: orderStatusFromStage(nextStage),
              updatedBy: actor.id,
              stage_history: {
                create: {
                  stage: nextStage,
                  status: "IN_PROGRESS",
                  notes: `Auto-advanced from ${STAGE_LABELS[task.stage] ?? task.stage} to ${STAGE_LABELS[nextStage] ?? nextStage}`,
                  changed_by: actor.id,
                  changed_at: now,
                },
              },
            },
          });

          spawned = await spawnTasksForRules({
            orderId: task.orderId,
            orderNumber: task.order?.order_number ?? task.order_number_snapshot ?? "ORDER",
            batchId: task.batchId ?? null,
            batchNumber: task.batch_number_snapshot ?? null,
            productSummary,
            totalQty: task.order?.items?.length === 1 ? Number(task.order.items[0].quantity) : task.quantity ? Number(task.quantity) : null,
            unit: task.order?.items?.length === 1 ? task.order.items[0].unit ?? null : task.unit ?? null,
            rules: nextRules as any[],
            actorId: actor.id,
            actorName: nameLabel,
            autoNotifyWhatsApp: false,
            tx,
          });
        } else if (task.stage === "DISPATCH" || task.stage === "DELIVERED") {
          await tx.crm_Orders.update({
            where: { id: task.orderId },
            data: {
              current_stage: "DELIVERED",
              stage_entered_at: now,
              status: "DELIVERED",
              actual_dispatch_date: now,
              updatedBy: actor.id,
            },
          });
        }
      }

      return { spawned, groupComplete };
    });

    await writeAuditLog({
      entityType: "order_task",
      entityId: task.id,
      action: "updated",
      changes: [
        { field: "approval_status", old: currentApproval, new: "APPROVED" },
        { field: "approval_remarks", old: null, new: remarks },
      ],
      userId: actor.id,
    });

    // Notify assignee of approval (non-fatal)
    if (task.assigned_to) {
      await autoQueueWhatsAppForTask({
        taskId: task.id,
        event: "task_approved",
        actorId: actor.id,
        recipientUserId: task.assigned_to,
        reason: remarks,
        locale: "hinglish",
        idempotencyKey: `wa:approved:${task.id}`,
      }).catch(() => undefined);
    }

    // Auto-notify next responsible employee(s) for newly spawned tasks
    for (const nextTask of txResult.spawned) {
      if (!nextTask.assigned_to) continue;
      await autoQueueWhatsAppForTask({
        taskId: nextTask.id,
        event: nextTask.stage === "DISPATCH" ? "ready_to_dispatch" : "new_task",
        actorId: actor.id,
        locale: "hinglish",
        idempotencyKey: `wa:new_task:${nextTask.id}:${nextTask.assigned_to}`,
      }).catch(() => undefined);
    }

    revalidateOrderWorkflowPaths(task.orderId);
    return {
      ok: true,
      approval_status: "APPROVED",
      groupComplete: txResult.groupComplete,
      nextTasksCreated: txResult.spawned.length,
      nextTasks: txResult.spawned,
    };
  } catch (err) {
    console.error("[APPROVE_ORDER_TASK]", err);
    return { error: "Failed to approve task" };
  }
}

/**
 * Authorized approver REJECTS a task with mandatory reason.
 * Preserves the rejected task in history and spawns a rework task automatically.
 */
export async function rejectOrderTask(raw: {
  taskId: string;
  reason: string;
  reassignTo?: string | null;
}) {
  let actor;
  try {
    actor = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    throw e;
  }

  const reason = raw.reason?.trim();
  if (!reason) return { error: "Rejection reason is mandatory." };

  try {
    const db = prismadb as any;
    const dbUser = await prismadb.users.findUnique({
      where: { id: actor.id },
      select: { id: true, role: true, department: true, active: true },
    });
    const subject = {
      id: actor.id,
      role: dbUser?.role ?? actor.role,
      department: dbUser?.department ?? null,
      active: dbUser?.active ?? true,
    };

    const task = await db.crm_OrderTasks.findUnique({
      where: { id: raw.taskId },
      include: { order: { select: { order_number: true } } },
    });
    if (!task) return { error: "Task not found" };

    const authCheck = canUserHoldOrRejectTask(subject, task);
    if (!authCheck.allowed) return { error: authCheck.reason };

    const now = new Date();
    const currentExec = deriveExecutionStatus(task);
    const currentApproval = deriveApprovalStatus(task);
    const nameLabel = actorLabel(subject.role, subject.department);
    const orderNumber = task.order?.order_number ?? task.order_number_snapshot ?? "ORDER";
    const reworkCode = makeReworkTaskCode(task.task_code, orderNumber);

    const reworkTask = await runInTransaction(async (tx) => {
      // Preserve rejected task in history
      await tx.crm_OrderTasks.update({
        where: { id: task.id },
        data: {
          approval_status: "REJECTED",
          rejection_reason: reason,
          status: "IN_PROGRESS",
          updatedBy: actor.id,
          history: {
            create: {
              actor_id: actor.id,
              actor_name: nameLabel,
              action: "rejected",
              from_status: task.status,
              to_status: "IN_PROGRESS",
              from_execution_status: currentExec,
              to_execution_status: currentExec,
              from_approval_status: currentApproval,
              to_approval_status: "REJECTED",
              note: reason,
            },
          },
        },
      });

      const created = await tx.crm_OrderTasks.create({
        data: {
          task_code: reworkCode,
          idempotency_key: buildTaskIdempotencyKey({
            orderId: task.orderId,
            batchId: task.batchId ?? null,
            stage: task.stage,
            reworkOfTaskId: task.id,
          }),
          orderId: task.orderId,
          batchId: task.batchId ?? null,
          order_number_snapshot: orderNumber,
          batch_number_snapshot: task.batch_number_snapshot ?? null,
          stage: task.stage,
          material_kind: task.material_kind ?? null,
          parallel_group: task.parallel_group ?? null,
          department: task.department,
          title: `REWORK: ${task.title}`,
          instructions: `Rework required because: ${reason}\n\n${task.instructions || STAGE_INSTRUCTIONS[task.stage]?.en || ""}`,
          product_summary: task.product_summary,
          quantity: task.quantity,
          unit: task.unit,
          priority: "HIGH",
          status: "NEW",
          execution_status: "ASSIGNED",
          approval_status: "PENDING",
          assigned_to: raw.reassignTo ?? task.assigned_to ?? null,
          backup_assignee_id: task.backup_assignee_id ?? null,
          approver_id: task.approver_id ?? actor.id,
          rework_of_task_id: task.id,
          due_at: new Date(now.getTime() + 24 * 60 * 60 * 1000),
          createdBy: actor.id,
          updatedBy: actor.id,
          history: {
            create: {
              actor_id: actor.id,
              actor_name: nameLabel,
              action: "rework_created",
              to_status: "NEW",
              to_execution_status: "ASSIGNED",
              to_approval_status: "PENDING",
              note: `Rework of ${task.task_code || task.id}: ${reason}`,
            },
          },
        },
        select: { id: true, task_code: true, assigned_to: true },
      });

      await tx.crm_OrderStageHistory.create({
        data: {
          orderId: task.orderId,
          batchId: task.batchId ?? null,
          taskId: task.id,
          stage: task.stage,
          status: "IN_PROGRESS",
          approval_status: "REJECTED",
          notes: `Rejected by ${nameLabel}: ${reason}. Rework task ${reworkCode} created.`,
          changed_by: actor.id,
          changed_at: now,
        },
      });

      return created;
    });

    await writeAuditLog({
      entityType: "order_task",
      entityId: task.id,
      action: "updated",
      changes: [
        { field: "approval_status", old: currentApproval, new: "REJECTED" },
        { field: "rejection_reason", old: null, new: reason },
      ],
      userId: actor.id,
    });

    if (reworkTask.assigned_to) {
      await autoQueueWhatsAppForTask({
        taskId: reworkTask.id,
        event: "task_rejected",
        actorId: actor.id,
        reason,
        locale: "hinglish",
        idempotencyKey: `wa:rejected:${reworkTask.id}`,
      }).catch(() => undefined);
    }

    revalidateOrderWorkflowPaths(task.orderId);
    return { ok: true, approval_status: "REJECTED", reworkTaskId: reworkTask.id, reworkTaskCode: reworkTask.task_code };
  } catch (err) {
    console.error("[REJECT_ORDER_TASK]", err);
    return { error: "Failed to reject task" };
  }
}

/**
 * Authorized approver / QC / QA puts a task ON HOLD with mandatory reason.
 * Blocks all dependent stages; QC/QA holds automatically place the order on QC_HOLD.
 */
export async function holdOrderTask(raw: { taskId: string; reason: string }) {
  let actor;
  try {
    actor = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    throw e;
  }

  const reason = raw.reason?.trim();
  if (!reason) return { error: "Hold reason is mandatory." };

  try {
    const db = prismadb as any;
    const dbUser = await prismadb.users.findUnique({
      where: { id: actor.id },
      select: { id: true, role: true, department: true, active: true },
    });
    const subject = {
      id: actor.id,
      role: dbUser?.role ?? actor.role,
      department: dbUser?.department ?? null,
      active: dbUser?.active ?? true,
    };

    const task = await db.crm_OrderTasks.findUnique({ where: { id: raw.taskId } });
    if (!task) return { error: "Task not found" };

    const authCheck = canUserHoldOrRejectTask(subject, task);
    if (!authCheck.allowed) return { error: authCheck.reason };

    const now = new Date();
    const currentExec = deriveExecutionStatus(task);
    const currentApproval = deriveApprovalStatus(task);
    const nameLabel = actorLabel(subject.role, subject.department);

    await runInTransaction(async (tx) => {
      await tx.crm_OrderTasks.update({
        where: { id: task.id },
        data: {
          execution_status: "BLOCKED",
          approval_status: "ON_HOLD",
          status: "BLOCKED",
          hold_reason: reason,
          blocked_reason: reason,
          updatedBy: actor.id,
          history: {
            create: {
              actor_id: actor.id,
              actor_name: nameLabel,
              action: "on_hold",
              from_status: task.status,
              to_status: "BLOCKED",
              from_execution_status: currentExec,
              to_execution_status: "BLOCKED",
              from_approval_status: currentApproval,
              to_approval_status: "ON_HOLD",
              note: reason,
            },
          },
        },
      });

      if (isQcStage(task.stage) || isQaStage(task.stage)) {
        await tx.crm_Orders.update({
          where: { id: task.orderId },
          data: {
            status: "QC_HOLD",
            qa_released: false,
            qc_hold_reason: reason,
            updatedBy: actor.id,
            stage_history: {
              create: {
                batchId: task.batchId ?? null,
                taskId: task.id,
                stage: task.stage,
                status: "ON_HOLD",
                approval_status: "ON_HOLD",
                notes: `ON HOLD by ${nameLabel}: ${reason}`,
                changed_by: actor.id,
                changed_at: now,
              },
            },
          },
        });
      } else {
        await tx.crm_OrderStageHistory.create({
          data: {
            orderId: task.orderId,
            batchId: task.batchId ?? null,
            taskId: task.id,
            stage: task.stage,
            status: "ON_HOLD",
            approval_status: "ON_HOLD",
            notes: `Task ON HOLD by ${nameLabel}: ${reason}`,
            changed_by: actor.id,
            changed_at: now,
          },
        });
      }
    });

    await writeAuditLog({
      entityType: "order_task",
      entityId: task.id,
      action: "updated",
      changes: [
        { field: "approval_status", old: currentApproval, new: "ON_HOLD" },
        { field: "hold_reason", old: null, new: reason },
      ],
      userId: actor.id,
    });

    await autoQueueWhatsAppForTask({
      taskId: task.id,
      event: isQcStage(task.stage) || isQaStage(task.stage) ? "qc_hold" : "task_on_hold",
      actorId: actor.id,
      reason,
      locale: "hinglish",
      idempotencyKey: `wa:hold:${task.id}:${now.toISOString().slice(0, 13)}`,
    }).catch(() => undefined);

    revalidateOrderWorkflowPaths(task.orderId);
    return { ok: true, approval_status: "ON_HOLD" };
  } catch (err) {
    console.error("[HOLD_ORDER_TASK]", err);
    return { error: "Failed to put task on hold" };
  }
}

/**
 * Releases a task from ON_HOLD back to active workflow (QA-only for QC/QA holds).
 */
export async function releaseHeldOrderTask(raw: { taskId: string; note?: string | null }) {
  let actor;
  try {
    actor = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    throw e;
  }

  try {
    const db = prismadb as any;
    const dbUser = await prismadb.users.findUnique({
      where: { id: actor.id },
      select: { id: true, role: true, department: true, active: true },
    });
    const subject = {
      id: actor.id,
      role: dbUser?.role ?? actor.role,
      department: dbUser?.department ?? null,
      active: dbUser?.active ?? true,
    };

    const task = await db.crm_OrderTasks.findUnique({ where: { id: raw.taskId } });
    if (!task) return { error: "Task not found" };

    if ((isQcStage(task.stage) || isQaStage(task.stage)) && !canUserReleaseQa(subject)) {
      return { error: "Only authorized QA department staff can release a QC/QA hold." };
    }
    const authCheck = canUserApproveTask(subject, task);
    if (!authCheck.allowed) return { error: authCheck.reason };

    const note = raw.note?.trim() || "Hold released — workflow resumed";
    const nameLabel = actorLabel(subject.role, subject.department);

    await runInTransaction(async (tx) => {
      await tx.crm_OrderTasks.update({
        where: { id: task.id },
        data: {
          execution_status: "IN_PROGRESS",
          approval_status: "PENDING",
          status: "IN_PROGRESS",
          hold_reason: null,
          blocked_reason: null,
          updatedBy: actor.id,
          history: {
            create: {
              actor_id: actor.id,
              actor_name: nameLabel,
              action: "hold_released",
              from_status: task.status,
              to_status: "IN_PROGRESS",
              from_execution_status: "BLOCKED",
              to_execution_status: "IN_PROGRESS",
              from_approval_status: "ON_HOLD",
              to_approval_status: "PENDING",
              note,
            },
          },
        },
      });
    });

    revalidateOrderWorkflowPaths(task.orderId);
    return { ok: true, execution_status: "IN_PROGRESS", approval_status: "PENDING" };
  } catch (err) {
    console.error("[RELEASE_HELD_TASK]", err);
    return { error: "Failed to release held task" };
  }
}

/**
 * Legacy-compatible status updater used by existing Phase 7–14 callers & tests.
 * Uses Prisma transactions, dual status sync, and reliable locale revalidation.
 */
export async function updateOrderTaskStatus(raw: {
  taskId: string;
  status: "ACCEPTED" | "IN_PROGRESS" | "BLOCKED" | "DONE";
  note?: string | null;
  fileKey?: string | null;
  fileName?: string | null;
}) {
  let actor;
  try {
    actor = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    throw e;
  }

  const statusParsed = taskStatusSchema.safeParse(raw.status);
  if (!raw.taskId || !statusParsed.success) {
    return { error: "Invalid task update" };
  }

  const nextStatus = statusParsed.data;
  const note = raw.note?.trim() || null;

  try {
    const db = prismadb as any;
    const task = await db.crm_OrderTasks.findUnique({
      where: { id: raw.taskId },
      include: {
        order: {
          include: {
            items: { select: { product_name: true, quantity: true, unit: true } },
          },
        },
      },
    });
    if (!task) return { error: "Task not found" };

    const isAllowed =
      actor.role === "admin" ||
      actor.role === "manager" ||
      task.assigned_to === actor.id ||
      task.backup_assignee_id === actor.id;
    if (!isAllowed) return { error: "Forbidden" };

    if (isQaStage(task.stage) && nextStatus === "DONE") {
      const dbUser = await prismadb.users.findUnique({
        where: { id: actor.id },
        select: { department: true, active: true },
      });
      if (dbUser?.active === false || dbUser?.department !== "QA") {
        return { error: "Only authorized QA department staff can release from QA." };
      }
    }

    const now = new Date();
    const prevExec = deriveExecutionStatus(task);
    const prevApproval = deriveApprovalStatus(task);
    const nextExec = deriveExecutionStatus({ status: nextStatus });
    const nextApproval =
      nextStatus === "BLOCKED"
        ? "ON_HOLD"
        : nextStatus === "DONE"
        ? "APPROVED"
        : prevApproval;

    const patch: Record<string, unknown> = {
      status: nextStatus,
      execution_status: nextExec,
      approval_status: nextApproval,
      updatedBy: actor.id,
    };
    if (nextStatus === "IN_PROGRESS" && !task.started_at) patch.started_at = now;
    if (nextStatus === "DONE") {
      patch.completed_at = now;
      patch.blocked_reason = null;
      patch.hold_reason = null;
    }
    if (nextStatus === "BLOCKED") {
      patch.blocked_reason = note || "Reported problem";
      patch.hold_reason = note || "Reported problem";
    }
    if (raw.fileKey) {
      patch.file_key = raw.fileKey;
      patch.file_name = raw.fileName || "attachment";
    }

    const nameLabel = actorLabel(actor.role);

    await runInTransaction(async (tx) => {
      await tx.crm_OrderTasks.update({
        where: { id: task.id },
        data: {
          ...patch,
          history: {
            create: {
              actor_id: actor.id,
              actor_name: nameLabel,
              action:
                nextStatus === "ACCEPTED"
                  ? "accepted"
                  : nextStatus === "IN_PROGRESS"
                  ? "started"
                  : nextStatus === "BLOCKED"
                  ? "blocked"
                  : "completed",
              from_status: task.status,
              to_status: nextStatus,
              from_execution_status: prevExec,
              to_execution_status: nextExec,
              from_approval_status: prevApproval,
              to_approval_status: nextApproval,
              note,
            },
          },
        },
      });

      if (isQcStage(task.stage) && nextStatus === "BLOCKED") {
        await tx.crm_Orders.update({
          where: { id: task.orderId },
          data: {
            status: "QC_HOLD",
            qa_released: false,
            qc_hold_reason: note || "QC hold raised on task",
            updatedBy: actor.id,
            stage_history: {
              create: {
                stage: task.stage,
                status: "ON_HOLD",
                notes: note || "QC hold raised — dispatch blocked until QA release.",
                changed_by: actor.id,
                changed_at: now,
              },
            },
          },
        });
      }

      if (nextStatus === "DONE") {
        let groupComplete = true;
        if (task.parallel_group) {
          const siblingsOpen = await tx.crm_OrderTasks.count({
            where: {
              orderId: task.orderId,
              parallel_group: task.parallel_group,
              status: { not: "DONE" },
            },
          });
          groupComplete = siblingsOpen === 0;
        }

        if (groupComplete) {
          const rules = await getWorkflowRulesWithFallback();
          const nextRules = getNextRulesAfterStage(task.stage, rules);
          if (nextRules.length > 0) {
            const nextStage = nextRules[0].stage;
            const productSummary =
              task.order?.items?.length > 0
                ? task.order.items
                    .map((i: any) => `${i.product_name} (${Number(i.quantity)}${i.unit ? ` ${i.unit}` : ""})`)
                    .join(", ")
                : null;

            await tx.crm_Orders.update({
              where: { id: task.orderId },
              data: {
                current_stage: nextStage,
                stage_entered_at: now,
                status: orderStatusFromStage(nextStage),
                updatedBy: actor.id,
                stage_history: {
                  create: {
                    stage: nextStage,
                    status: "IN_PROGRESS",
                    notes: `Advanced from ${STAGE_LABELS[task.stage] ?? task.stage} to ${STAGE_LABELS[nextStage] ?? nextStage}`,
                    changed_by: actor.id,
                    changed_at: now,
                  },
                },
              },
            });

            await spawnTasksForRules({
              orderId: task.orderId,
              orderNumber: task.order.order_number,
              productSummary,
              totalQty: task.order.items.length === 1 ? Number(task.order.items[0].quantity) : null,
              unit: task.order.items.length === 1 ? task.order.items[0].unit ?? null : null,
              rules: nextRules as any[],
              actorId: actor.id,
              actorName: nameLabel,
              autoNotifyWhatsApp: false,
              tx,
            });
          } else if (task.stage === "DISPATCH") {
            await tx.crm_Orders.update({
              where: { id: task.orderId },
              data: {
                current_stage: "DELIVERED",
                stage_entered_at: now,
                status: "DELIVERED",
                actual_dispatch_date: now,
                updatedBy: actor.id,
              },
            });
          }
        }
      }
    });

    revalidateOrderWorkflowPaths(task.orderId);
    return { ok: true, execution_status: nextExec, approval_status: nextApproval };
  } catch (err) {
    console.error("[UPDATE_ORDER_TASK_STATUS]", err);
    return { error: "Failed to update task" };
  }
}

export async function assignOrderTask(raw: {
  taskId: string;
  assigned_to: string | null;
  backup_assignee_id?: string | null;
  approver_id?: string | null;
  note?: string | null;
}) {
  let actor;
  try {
    actor = await requireRole(["admin", "manager"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  try {
    const db = prismadb as any;
    const task = await db.crm_OrderTasks.update({
      where: { id: raw.taskId },
      data: {
        assigned_to: raw.assigned_to || null,
        backup_assignee_id: raw.backup_assignee_id ?? undefined,
        approver_id: raw.approver_id ?? undefined,
        updatedBy: actor.id,
        history: {
          create: {
            actor_id: actor.id,
            actor_name: actorLabel(actor.role),
            action: "reassigned",
            note: raw.note || "Assignee updated manually",
          },
        },
      },
      select: { id: true, orderId: true, assigned_to: true },
    });

    if (task.assigned_to) {
      await autoQueueWhatsAppForTask({
        taskId: task.id,
        event: "new_task",
        actorId: actor.id,
        locale: "hinglish",
        idempotencyKey: `wa:reassign:${task.id}:${task.assigned_to}:${new Date().toISOString().slice(0, 16)}`,
      }).catch(() => undefined);
    }

    revalidateOrderWorkflowPaths(task.orderId);
    return { ok: true };
  } catch (err) {
    console.error("[ASSIGN_ORDER_TASK]", err);
    return { error: "Failed to assign task" };
  }
}

export async function addOrderTaskComment(raw: { taskId: string; body: string }) {
  let actor;
  try {
    actor = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    throw e;
  }

  const body = raw.body?.trim();
  if (!raw.taskId || !body) return { error: "Comment cannot be empty" };

  try {
    const db = prismadb as any;
    const task = await db.crm_OrderTasks.findUnique({
      where: { id: raw.taskId },
      select: { id: true, orderId: true },
    });
    if (!task) return { error: "Task not found" };

    await runInTransaction(async (tx) => {
      await tx.crm_OrderTaskComments.create({
        data: {
          taskId: task.id,
          author_id: actor.id,
          author_name: actorLabel(actor.role),
          body,
        },
      });
      await tx.crm_OrderTaskHistory.create({
        data: {
          taskId: task.id,
          actor_id: actor.id,
          actor_name: actorLabel(actor.role),
          action: "commented",
          note: body.slice(0, 200),
        },
      });
    });
    revalidateOrderWorkflowPaths(task.orderId);
    return { ok: true };
  } catch (err) {
    console.error("[ADD_TASK_COMMENT]", err);
    return { error: "Failed to add comment" };
  }
}
