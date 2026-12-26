"use server";

import { prismadb } from "@/lib/prisma";
import { requireAuthenticated, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { canUserPlaceQcHold, canUserReleaseQa, isDispatchBlocked } from "@/lib/orders/workflow";
import { checkOrderBatchesForDispatch } from "@/lib/erp/quality-gates";
import { runInTransaction } from "@/lib/prisma-tx";
import { revalidateOrderWorkflowPaths } from "@/lib/orders/task-revalidate";
import { getWorkflowRulesWithFallback } from "./workflow-rules";
import { spawnTasksForRules } from "./confirm-order";

export async function putOrderOnQcHold(raw: { orderId: string; reason: string }) {
  let actor;
  try {
    actor = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    throw e;
  }

  const dbUser = await prismadb.users.findUnique({
    where: { id: actor.id },
    select: { role: true, department: true, active: true },
  });
  if (!canUserPlaceQcHold({ role: dbUser?.role ?? actor.role, department: dbUser?.department, active: dbUser?.active })) {
    return { error: "Only authorized QC or QA department users can place a QC hold." };
  }

  const reason = raw.reason?.trim();
  if (!raw.orderId || !reason) {
    return { error: "Hold reason is required." };
  }

  try {
    const now = new Date();
    await runInTransaction(async (tx) => {
      await tx.crm_Orders.update({
        where: { id: raw.orderId },
        data: {
          status: "QC_HOLD",
          qa_released: false,
          qa_released_at: null,
          qa_released_by: null,
          qc_hold_reason: reason,
          current_stage: "QC",
          stage_entered_at: now,
          updatedBy: actor.id,
          stage_history: {
            create: {
              stage: "QC",
              status: "ON_HOLD",
              approval_status: "ON_HOLD",
              notes: `QC Hold: ${reason}`,
              changed_by: actor.id,
              changed_at: now,
            },
          },
        },
      });
    });
    await writeAuditLog({
      entityType: "order",
      entityId: raw.orderId,
      action: "updated",
      changes: [
        { field: "status", old: null, new: "QC_HOLD" },
        { field: "qc_hold_reason", old: null, new: reason },
      ],
      userId: actor.id,
    });
    revalidateOrderWorkflowPaths(raw.orderId);
    return { ok: true };
  } catch (err) {
    console.error("[PUT_ORDER_QC_HOLD]", err);
    return { error: "Failed to place order on QC hold." };
  }
}

export async function releaseOrderFromQa(raw: { orderId: string; note?: string | null }) {
  let actor;
  try {
    actor = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    throw e;
  }

  const dbUser = await prismadb.users.findUnique({
    where: { id: actor.id },
    select: { department: true, role: true, active: true },
  });

  if (!canUserReleaseQa({ role: dbUser?.role ?? actor.role, department: dbUser?.department, active: dbUser?.active })) {
    return { error: "Only authorized QA department staff can release an order from QA." };
  }

  try {
    const db = prismadb as any;
    const order = await db.crm_Orders.findUnique({
      where: { id: raw.orderId },
      include: {
        items: { select: { product_name: true, quantity: true, unit: true } },
        manufacturing_batches: { select: { id: true, batch_number: true, qaDisposition: true } },
      },
    });
    if (!order) return { error: "Order not found" };

    // Enforce batch-level QA release: order-level qa_released cannot bypass unreleased/HOLD/REJECTED batches.
    const batchGate = checkOrderBatchesForDispatch(order.manufacturing_batches);
    if (!batchGate.allowed) {
      return { error: batchGate.reason };
    }

    const now = new Date();
    const note = raw.note?.trim() || "Released by QA for dispatch";
    const rules = await getWorkflowRulesWithFallback();
    const dispatchRules = rules.filter((r: any) => r.stage === "DISPATCH" && r.is_active !== false);
    const productSummary =
      order.items.length > 0
        ? order.items
            .map((i: any) => `${i.product_name} (${Number(i.quantity)}${i.unit ? ` ${i.unit}` : ""})`)
            .join(", ")
        : null;

    await runInTransaction(async (tx) => {
      await tx.crm_Orders.update({
        where: { id: order.id },
        data: {
          qa_released: true,
          qa_released_at: now,
          qa_released_by: actor.id,
          qc_hold_reason: null,
          status: "READY_FOR_DISPATCH",
          current_stage: "DISPATCH",
          stage_entered_at: now,
          updatedBy: actor.id,
          stage_history: {
            create: {
              stage: "QA_RELEASE",
              status: "COMPLETED",
              approval_status: "APPROVED",
              notes: note,
              changed_by: actor.id,
              changed_at: now,
            },
          },
        },
      });

      await tx.crm_OrderTasks.updateMany({
        where: { orderId: order.id, stage: "QA_RELEASE", status: { not: "DONE" } },
        data: {
          status: "DONE",
          execution_status: "COMPLETED",
          approval_status: "APPROVED",
          approved_by: actor.id,
          approved_at: now,
          approval_remarks: note,
          completed_at: now,
          updatedBy: actor.id,
        },
      });

      await spawnTasksForRules({
        orderId: order.id,
        orderNumber: order.order_number,
        productSummary,
        totalQty: order.items.length === 1 ? Number(order.items[0].quantity) : null,
        unit: order.items.length === 1 ? order.items[0].unit ?? null : null,
        rules: dispatchRules,
        actorId: actor.id,
        actorName: actor.role === "admin" ? "Admin" : actor.role === "manager" ? "Manager" : "QA",
        autoNotifyWhatsApp: false,
        tx,
      });
    });

    await writeAuditLog({
      entityType: "order",
      entityId: order.id,
      action: "updated",
      changes: [
        { field: "qa_released", old: Boolean(order.qa_released), new: true },
        { field: "status", old: order.status, new: "READY_FOR_DISPATCH" },
      ],
      userId: actor.id,
    });

    revalidateOrderWorkflowPaths(order.id);
    return { ok: true };
  } catch (err) {
    console.error("[RELEASE_ORDER_QA]", err);
    return { error: "Failed to release order from QA." };
  }
}

export async function createDispatchForOrder(raw: {
  orderId: string;
  dispatch_number?: string | null;
  transporter?: string | null;
  tracking_number?: string | null;
  destination?: string | null;
  remarks?: string | null;
}) {
  let actor;
  try {
    actor = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  const dbUser = await prismadb.users.findUnique({
    where: { id: actor.id },
    select: { role: true, department: true, active: true },
  });
  const canDispatch =
    dbUser?.active !== false &&
    (actor.role === "admin" || actor.role === "manager" || dbUser?.department === "DISPATCH");
  if (!canDispatch) {
    return { error: "Forbidden" };
  }

  try {
    const db = prismadb as any;
    const order = await db.crm_Orders.findUnique({
      where: { id: raw.orderId },
      select: {
        id: true,
        order_number: true,
        status: true,
        qa_released: true,
        manufacturing_batches: {
          select: { id: true, batch_number: true, qaDisposition: true },
        },
      },
    });
    if (!order) return { error: "Order not found" };

    // Strict batch-level + order-level QA release gate
    const batchGate = checkOrderBatchesForDispatch(order.manufacturing_batches);
    if (!batchGate.allowed) {
      return { error: batchGate.reason };
    }
    if (isDispatchBlocked(order, order.manufacturing_batches)) {
      return {
        error: "Dispatch is blocked until QA releases this order and all linked batches. Clear any QC hold and complete QA release first.",
      };
    }

    const now = new Date();
    const dispatch = await runInTransaction(async (tx) => {
      const created = await tx.crm_Dispatches.create({
        data: {
          orderId: order.id,
          dispatch_number: raw.dispatch_number?.trim() || `DSP-${order.order_number}-${Date.now().toString().slice(-4)}`,
          dispatch_date: now,
          status: "DISPATCHED",
          transporter: raw.transporter?.trim() || null,
          tracking_number: raw.tracking_number?.trim() || null,
          destination: raw.destination?.trim() || null,
          remarks: raw.remarks?.trim() || null,
          createdBy: actor.id,
        },
        select: { id: true, dispatch_number: true },
      });

      await tx.crm_Orders.update({
        where: { id: order.id },
        data: {
          status: "DELIVERED",
          current_stage: "DELIVERED",
          stage_entered_at: now,
          actual_dispatch_date: now,
          updatedBy: actor.id,
          stage_history: {
            create: {
              stage: "DISPATCH",
              status: "COMPLETED",
              approval_status: "APPROVED",
              notes: `Dispatched (${created.dispatch_number})${raw.transporter ? ` via ${raw.transporter}` : ""}`,
              changed_by: actor.id,
              changed_at: now,
            },
          },
        },
      });

      await tx.crm_OrderTasks.updateMany({
        where: { orderId: order.id, stage: "DISPATCH", status: { not: "DONE" } },
        data: {
          status: "DONE",
          execution_status: "COMPLETED",
          approval_status: "APPROVED",
          completed_at: now,
          updatedBy: actor.id,
        },
      });

      return created;
    });

    revalidateOrderWorkflowPaths(order.id);
    return { ok: true, data: dispatch };
  } catch (err) {
    console.error("[CREATE_DISPATCH]", err);
    return { error: "Failed to record dispatch." };
  }
}
