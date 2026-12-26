"use server";

import { prismadb } from "@/lib/prisma";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { getWorkflowRulesWithFallback } from "./workflow-rules";
import {
  buildTaskIdempotencyKey,
  STAGE_INSTRUCTIONS,
  STAGE_LABELS,
} from "@/lib/orders/workflow";
import { runInTransaction } from "@/lib/prisma-tx";
import { revalidateOrderWorkflowPaths } from "@/lib/orders/task-revalidate";
import { autoQueueWhatsAppForTask } from "@/actions/crm/whatsapp-queue";

function makeReadableTaskCode(orderNumber: string, stage: string, suffix?: string): string {
  const ordClean = (orderNumber || "ORD").replace(/[^A-Z0-9]/gi, "").slice(-6).toUpperCase();
  const stageShort = stage
    .split("_")
    .map((p) => p[0])
    .join("")
    .slice(0, 4)
    .toUpperCase();
  const rand = (suffix || Math.random().toString(36).slice(2, 6)).toUpperCase();
  return `TSK-${ordClean}-${stageShort}-${rand}`;
}

export async function spawnTasksForRules(params: {
  orderId: string;
  orderNumber: string;
  batchId?: string | null;
  batchNumber?: string | null;
  productSummary: string | null;
  totalQty: number | null;
  unit: string | null;
  rules: Array<{
    stage: string;
    department: string;
    default_assignee_id?: string | null;
    backup_assignee_id?: string | null;
    due_hours: number;
    parallel_group?: string | null;
    is_active?: boolean;
  }>;
  actorId: string | null;
  actorName: string;
  autoNotifyWhatsApp?: boolean;
  tx?: any;
}) {
  const db = params.tx ?? (prismadb as any);
  const now = new Date();
  const created: any[] = [];

  for (const rule of params.rules) {
    if (rule.is_active === false) continue;

    const idempotencyKey = buildTaskIdempotencyKey({
      orderId: params.orderId,
      batchId: params.batchId ?? null,
      stage: rule.stage,
      reworkOfTaskId: null,
    });

    // Duplicate prevention: check both idempotency key and active open task for same order+stage
    const existing = await db.crm_OrderTasks.findFirst({
      where: {
        OR: [
          { idempotency_key: idempotencyKey },
          {
            orderId: params.orderId,
            stage: rule.stage,
            ...(params.batchId ? { batchId: params.batchId } : {}),
            status: { not: "DONE" },
          },
        ],
      },
      select: { id: true },
    });
    if (existing) continue;

    const dueAt = new Date(now.getTime() + (rule.due_hours || 24) * 60 * 60 * 1000);
    const label = STAGE_LABELS[rule.stage] ?? rule.stage;
    const materialKind =
      rule.stage === "RM_PROCUREMENT" || rule.stage === "RM_STOCK_APPROVAL"
        ? "RM"
        : rule.stage === "PM_PROCUREMENT" || rule.stage === "PM_STOCK_APPROVAL"
        ? "PM"
        : null;
    const instructions = STAGE_INSTRUCTIONS[rule.stage]?.en ?? `Complete stage: ${label}`;
    const taskCode = makeReadableTaskCode(params.orderNumber, rule.stage);

    const task = await db.crm_OrderTasks.create({
      data: {
        task_code: taskCode,
        idempotency_key: idempotencyKey,
        orderId: params.orderId,
        batchId: params.batchId ?? null,
        order_number_snapshot: params.orderNumber,
        batch_number_snapshot: params.batchNumber ?? null,
        stage: rule.stage,
        material_kind: materialKind,
        parallel_group: rule.parallel_group ?? null,
        department: rule.department,
        title: `${params.orderNumber} — ${label}`,
        instructions,
        product_summary: params.productSummary,
        quantity: params.totalQty,
        unit: params.unit,
        priority:
          rule.stage === "QC" ||
          rule.stage === "INCOMING_QC" ||
          rule.stage === "IN_PROCESS_QC" ||
          rule.stage === "FINISHED_PRODUCT_QC" ||
          rule.stage === "QA_RELEASE" ||
          rule.stage === "FINAL_DISPATCH_APPROVAL"
            ? "HIGH"
            : "NORMAL",
        status: "NEW",
        execution_status: "ASSIGNED",
        approval_status: "PENDING",
        assigned_to: rule.default_assignee_id ?? null,
        backup_assignee_id: rule.backup_assignee_id ?? null,
        due_at: dueAt,
        createdBy: params.actorId ?? undefined,
        updatedBy: params.actorId ?? undefined,
        history: {
          create: {
            actor_id: params.actorId ?? undefined,
            actor_name: params.actorName,
            action: "created",
            to_status: "NEW",
            to_execution_status: "ASSIGNED",
            to_approval_status: "PENDING",
            note: `Task created for stage ${label}`,
          },
        },
      },
      select: {
        id: true,
        task_code: true,
        stage: true,
        department: true,
        assigned_to: true,
        due_at: true,
      },
    });
    created.push(task);
  }

  // Auto-queue WhatsApp notifications AFTER DB inserts succeed (never fails task creation)
  if (params.autoNotifyWhatsApp !== false) {
    for (const task of created) {
      if (!task.assigned_to) continue;
      try {
        await autoQueueWhatsAppForTask({
          taskId: task.id,
          event: task.stage === "DISPATCH" ? "ready_to_dispatch" : "new_task",
          actorId: params.actorId,
          locale: "hinglish",
          idempotencyKey: `wa:new_task:${task.id}:${task.assigned_to}`,
        });
      } catch {
        // Non-fatal: task persists safely even if staff has no WhatsApp consent/number
      }
    }
  }

  return created;
}

export async function confirmOrder(orderId: string) {
  let actor;
  try {
    actor = await requireRole(["admin", "manager"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  if (!orderId) return { error: "Order ID is required" };

  try {
    const db = prismadb as any;
    const order = await db.crm_Orders.findUnique({
      where: { id: orderId },
      include: {
        items: { select: { product_name: true, quantity: true, unit: true } },
      },
    });
    if (!order) return { error: "Order not found" };
    if (order.status === "CANCELLED") return { error: "Cannot confirm a cancelled order" };

    const rules = await getWorkflowRulesWithFallback();
    const activeRules = rules
      .filter((r: any) => r.is_active !== false)
      .sort((a: any, b: any) => a.sort_order - b.sort_order);

    const firstOrder = activeRules.length > 0 ? activeRules[0].sort_order : 10;
    const firstRules = activeRules.filter((r: any) => r.sort_order === firstOrder);
    const firstStage = firstRules[0]?.stage ?? "RM_PROCUREMENT";

    const productSummary =
      order.items.length > 0
        ? order.items
            .map((i: any) => `${i.product_name} (${Number(i.quantity)}${i.unit ? ` ${i.unit}` : ""})`)
            .join(", ")
        : null;
    const totalQty = order.items.length === 1 ? Number(order.items[0].quantity) : null;
    const unit = order.items.length === 1 ? order.items[0].unit ?? null : null;

    const now = new Date();
    const actorName = actor.role === "admin" ? "Admin" : actor.role === "manager" ? "Manager" : "Staff";

    const createdTasks = await runInTransaction(async (tx) => {
      await tx.crm_Orders.update({
        where: { id: order.id },
        data: {
          status: "IN_PRODUCTION",
          current_stage: firstStage,
          stage_entered_at: now,
          updatedBy: actor.id,
          stage_history: {
            create: {
              stage: "ORDER_CONFIRMED",
              status: "COMPLETED",
              notes: `Order confirmed; spawned ${firstRules.length} initial task(s).`,
              changed_by: actor.id,
              changed_at: now,
            },
          },
        },
      });

      return spawnTasksForRules({
        orderId: order.id,
        orderNumber: order.order_number,
        productSummary,
        totalQty,
        unit,
        rules: firstRules,
        actorId: actor.id,
        actorName,
        autoNotifyWhatsApp: false, // queued right after transaction commits
        tx,
      });
    });

    // Queue WhatsApp notifications after commit so links always point to committed tasks
    for (const task of createdTasks) {
      if (!task.assigned_to) continue;
      try {
        await autoQueueWhatsAppForTask({
          taskId: task.id,
          event: "new_task",
          actorId: actor.id,
          locale: "hinglish",
          idempotencyKey: `wa:new_task:${task.id}:${task.assigned_to}`,
        });
      } catch {
        // Non-fatal
      }
    }

    revalidateOrderWorkflowPaths(order.id);
    return { ok: true, tasksCreated: createdTasks.length, tasks: createdTasks };
  } catch (err) {
    console.error("[CONFIRM_ORDER]", err);
    return { error: "Failed to confirm order" };
  }
}
