"use server";

import { prismadb } from "@/lib/prisma";
import { requireAuthenticated } from "@/lib/authz";
import { serializeDecimals, serializeDecimalsList } from "@/lib/serialize-decimals";
import { isMissingSchemaError } from "@/lib/prisma-errors";
import { getNextRulesAfterStage, STAGE_LABELS } from "@/lib/orders/workflow";
import { getWorkflowRulesWithFallback } from "./workflow-rules";

export async function getOrderById(orderId: string) {
  await requireAuthenticated();
  try {
    const db = prismadb as any;
    if (!db.crm_Orders?.findUnique) {
      return { data: null, migrationRequired: true as const };
    }
    const order = await db.crm_Orders.findUnique({
      where: { id: orderId },
      include: {
        account: { select: { id: true, name: true } },
        partner: { select: { id: true, name: true, type: true } },
        manufacturer_account: { select: { id: true, name: true } },
        qa_released_by_user: { select: { id: true, name: true, email: true } },
        items: { orderBy: { createdAt: "asc" } },
        manufacturing_batches: {
          orderBy: { createdAt: "desc" },
          include: { stage_progress: true },
        },
        dispatches: {
          orderBy: { createdAt: "desc" },
          include: { items: true },
        },
        stage_history: {
          orderBy: { changed_at: "desc" },
          include: { changed_by_user: { select: { id: true, name: true, email: true } } },
        },
        order_tasks: {
          orderBy: [{ due_at: "asc" }, { createdAt: "asc" }],
          include: {
            assignee: { select: { id: true, name: true, email: true, department: true } },
            backup_assignee: { select: { id: true, name: true, email: true } },
            comments: { orderBy: { createdAt: "desc" }, take: 20 },
            history: { orderBy: { createdAt: "desc" }, take: 20 },
          },
        },
      },
    });
    return { data: order ? serializeDecimals(order) : null, migrationRequired: false as const };
  } catch (err) {
    if (isMissingSchemaError(err)) {
      return { data: null, migrationRequired: true as const };
    }
    console.error("[GET_ORDER_BY_ID]", err);
    throw err;
  }
}

export async function getWhereIsMyProductBoard(search?: string) {
  await requireAuthenticated();
  const q = (search ?? "").trim();

  try {
    const db = prismadb as any;
    if (!db.crm_Orders?.findMany) {
      return { data: [], migrationRequired: true as const };
    }

    const where = q
      ? {
          OR: [
            { order_number: { contains: q, mode: "insensitive" } },
            { items: { some: { product_name: { contains: q, mode: "insensitive" } } } },
            { manufacturing_batches: { some: { batch_number: { contains: q, mode: "insensitive" } } } },
          ],
        }
      : {};

    const [orders, rules] = await Promise.all([
      db.crm_Orders.findMany({
        where,
        orderBy: [{ updatedAt: "desc" }],
        take: 100,
        include: {
          items: { select: { product_name: true, quantity: true, unit: true } },
          manufacturing_batches: { select: { id: true, batch_number: true, qc_status: true } },
          order_tasks: {
            where: { status: { not: "DONE" } },
            include: { assignee: { select: { id: true, name: true, email: true } } },
            orderBy: { due_at: "asc" },
          },
        },
      }),
      getWorkflowRulesWithFallback(),
    ]);

    const now = new Date();
    const board = orders.map((o: any) => {
      const openTasks = o.order_tasks ?? [];
      const primaryTask = openTasks[0] ?? null;
      const isDelayed = openTasks.some(
        (t: any) => t.due_at && new Date(t.due_at).getTime() < now.getTime()
      );
      const nextRules = o.current_stage
        ? getNextRulesAfterStage(o.current_stage, rules)
        : [];
      const nextStep =
        o.status === "QC_HOLD"
          ? "QA release required"
          : o.status === "DELIVERED"
          ? "Completed"
          : nextRules.length > 0
          ? nextRules.map((r: any) => STAGE_LABELS[r.stage] ?? r.stage).join(", ")
          : "—";

      return {
        id: o.id,
        order_number: o.order_number,
        status: o.status,
        current_stage: o.current_stage,
        stage_entered_at: o.stage_entered_at ?? o.createdAt,
        qa_released: Boolean(o.qa_released),
        qc_hold_reason: o.qc_hold_reason ?? null,
        products: (o.items ?? []).map((i: any) => i.product_name).join(", ") || "—",
        batches: (o.manufacturing_batches ?? []).map((b: any) => b.batch_number).join(", ") || "—",
        owners: Array.from(
          new Set(
            openTasks
              .map((t: any) => t.assignee?.name || t.assignee?.email || t.department)
              .filter(Boolean)
          )
        ).join(", ") || "Unassigned",
        primary_due_at: primaryTask?.due_at ?? null,
        is_delayed: isDelayed,
        open_task_count: openTasks.length,
        next_step: nextStep,
      };
    });

    return { data: serializeDecimalsList(board), migrationRequired: false as const };
  } catch (err) {
    if (isMissingSchemaError(err)) {
      return { data: [], migrationRequired: true as const };
    }
    console.error("[GET_WHERE_IS_MY_PRODUCT_BOARD]", err);
    throw err;
  }
}
