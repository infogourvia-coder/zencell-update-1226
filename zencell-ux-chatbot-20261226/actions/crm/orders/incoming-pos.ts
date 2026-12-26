"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { isMissingSchemaError } from "@/lib/prisma-errors";
import { confirmOrder } from "./confirm-order";

export async function getIncomingPurchaseOrders() {
  try {
    await requireRole(["admin", "manager"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { data: [], migrationRequired: false, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { data: [], migrationRequired: false, error: "Forbidden" };
    throw e;
  }

  try {
    const db = prismadb as any;
    if (!db.crm_IncomingPurchaseOrders?.findMany) {
      return { data: [], migrationRequired: true as const };
    }
    const rows = await db.crm_IncomingPurchaseOrders.findMany({
      orderBy: [{ status: "asc" }, { received_at: "desc" }, { createdAt: "desc" }],
      include: {
        order: { select: { id: true, order_number: true, status: true } },
      },
      take: 100,
    });
    return { data: rows, migrationRequired: false as const };
  } catch (err) {
    if (isMissingSchemaError(err)) {
      return { data: [], migrationRequired: true as const };
    }
    console.error("[GET_INCOMING_PURCHASE_ORDERS]", err);
    throw err;
  }
}

const createFromPoSchema = z.object({
  incomingPoId: z.string().uuid(),
  order_number: z.string().trim().min(1, "Order / PO number is required").max(120),
  customer_name: z.string().trim().max(200).optional().nullable(),
  product_name: z.string().trim().min(1, "Product name is required").max(250),
  quantity: z.coerce.number().positive("Quantity must be greater than 0"),
  unit: z.string().trim().max(40).optional().nullable(),
  rate: z.string().trim().max(40).optional().nullable(),
  expected_dispatch_date: z.string().optional().nullable(),
  remarks: z.string().trim().max(2000).optional().nullable(),
  confirm_immediately: z.boolean().optional().default(false),
});

export async function createOrderFromIncomingPo(
  raw: z.input<typeof createFromPoSchema>
) {
  let actor;
  try {
    actor = await requireRole(["admin", "manager"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  const parsed = createFromPoSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid PO review details" };
  }
  const d = parsed.data;

  try {
    const db = prismadb as any;
    const po = await db.crm_IncomingPurchaseOrders.findUnique({
      where: { id: d.incomingPoId },
      select: { id: true, status: true, orderId: true },
    });
    if (!po) return { error: "PO review item not found" };
    if (po.status === "ORDER_CREATED" && po.orderId) {
      return { error: "An order was already created from this PO." };
    }

    const existingOrder = await db.crm_Orders.findUnique({
      where: { order_number: d.order_number },
      select: { id: true },
    });
    if (existingOrder) {
      return { error: `Order number "${d.order_number}" already exists.` };
    }

    const notesParts = [
      d.customer_name ? `Customer: ${d.customer_name}` : null,
      d.rate ? `Rate: ${d.rate}` : null,
      d.remarks || null,
    ].filter(Boolean);

    const order = await db.crm_Orders.create({
      data: {
        order_number: d.order_number,
        status: "DRAFT",
        expected_dispatch_date: d.expected_dispatch_date
          ? new Date(d.expected_dispatch_date)
          : null,
        remarks: notesParts.join("\n") || null,
        createdBy: actor.id,
        updatedBy: actor.id,
        items: {
          create: {
            product_name: d.product_name,
            quantity: d.quantity,
            unit: d.unit || null,
            notes: d.rate ? `Rate: ${d.rate}` : null,
          },
        },
        stage_history: {
          create: {
            stage: "ORDER_CONFIRMED",
            status: "NOT_STARTED",
            notes: "Created manually from Gmail PO review",
            changed_by: actor.id,
            changed_at: new Date(),
          },
        },
      },
      select: { id: true, order_number: true },
    });

    await db.crm_IncomingPurchaseOrders.update({
      where: { id: po.id },
      data: {
        status: "ORDER_CREATED",
        orderId: order.id,
        po_number: d.order_number,
        customer_name: d.customer_name || undefined,
        reviewed_by: actor.id,
        reviewed_at: new Date(),
      },
    });

    if (d.confirm_immediately) {
      await confirmOrder(order.id);
    }

    revalidatePath("/[locale]/(routes)/crm/incoming-pos", "page");
    revalidatePath("/[locale]/(routes)/crm/orders", "page");
    revalidatePath("/[locale]/(routes)/crm/tasks", "page");
    revalidatePath("/[locale]/(routes)/crm/tracking", "page");

    return { ok: true, orderId: order.id, orderNumber: order.order_number };
  } catch (err) {
    console.error("[CREATE_ORDER_FROM_PO]", err);
    return { error: "Failed to create order from PO." };
  }
}

export async function rejectIncomingPo(raw: { incomingPoId: string; note?: string }) {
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
    await db.crm_IncomingPurchaseOrders.update({
      where: { id: raw.incomingPoId },
      data: {
        status: "REJECTED",
        review_notes: raw.note?.trim() || "Rejected during review",
        reviewed_by: actor.id,
        reviewed_at: new Date(),
      },
    });
    revalidatePath("/[locale]/(routes)/crm/incoming-pos", "page");
    return { ok: true };
  } catch (err) {
    console.error("[REJECT_INCOMING_PO]", err);
    return { error: "Failed to reject PO." };
  }
}
