"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { confirmOrder } from "./confirm-order";

const schema = z.object({
  enquiryId: z.string().uuid(),
  order_number: z.string().trim().min(1, "Order number is required").max(120),
  product_name: z.string().trim().min(1, "Product name is required").max(250),
  quantity: z.coerce.number().positive("Quantity must be greater than 0"),
  unit: z.string().trim().max(40).optional().nullable(),
  order_value: z.coerce.number().nonnegative().optional().nullable(),
  expected_dispatch_date: z.string().optional().nullable(),
  confirm_immediately: z.boolean().optional().default(true),
});

/**
 * Converts an enquiry (including ad-generated enquiries) into an order
 * linked via `source_enquiry_id` and optionally starts Phase 7 production tasks.
 */
export async function createOrderFromEnquiry(raw: z.input<typeof schema>) {
  let actor;
  try {
    actor = await requireRole(["admin", "manager"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid input" };
  }
  const d = parsed.data;

  try {
    const db = prismadb as any;
    const enquiry = await db.crm_Enquiries.findUnique({
      where: { id: d.enquiryId },
      select: { id: true, ref_id: true, account_id: true, assigned_to: true },
    });
    if (!enquiry) return { error: "Enquiry not found" };

    const already = await db.crm_Orders.findFirst({
      where: { source_enquiry_id: enquiry.id },
      select: { id: true, order_number: true },
    });
    if (already) {
      return {
        ok: true,
        orderId: already.id,
        orderNumber: already.order_number,
        alreadyConverted: true,
      };
    }

    const existing = await db.crm_Orders.findUnique({
      where: { order_number: d.order_number },
      select: { id: true },
    });
    if (existing) {
      return { error: `Order number "${d.order_number}" already exists.` };
    }

    const order = await db.crm_Orders.create({
      data: {
        order_number: d.order_number,
        status: "DRAFT",
        source_enquiry_id: enquiry.id,
        accountId: enquiry.account_id ?? null,
        assigned_to: enquiry.assigned_to ?? actor.id,
        order_value: d.order_value ?? null,
        expected_dispatch_date: d.expected_dispatch_date
          ? new Date(d.expected_dispatch_date)
          : null,
        createdBy: actor.id,
        updatedBy: actor.id,
        items: {
          create: {
            product_name: d.product_name,
            quantity: d.quantity,
            unit: d.unit || null,
          },
        },
        stage_history: {
          create: {
            stage: "ORDER_CONFIRMED",
            status: "NOT_STARTED",
            notes: `Created from enquiry ${enquiry.ref_id}`,
            changed_by: actor.id,
            changed_at: new Date(),
          },
        },
      },
      select: { id: true, order_number: true },
    });

    if (d.confirm_immediately) {
      await confirmOrder(order.id);
    }

    revalidatePath("/[locale]/(routes)/crm/orders", "page");
    revalidatePath(`/[locale]/(routes)/crm/enquiries/${enquiry.id}`, "page");
    revalidatePath("/[locale]/(routes)/reports/enquiries", "page");
    return { ok: true, orderId: order.id, orderNumber: order.order_number };
  } catch (err) {
    console.error("[CREATE_ORDER_FROM_ENQUIRY]", err);
    return { error: "Failed to create order from enquiry" };
  }
}
