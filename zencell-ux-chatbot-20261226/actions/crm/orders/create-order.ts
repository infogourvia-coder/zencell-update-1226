"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prismadb } from "@/lib/prisma";
import { requireAuthenticated, AuthenticationError } from "@/lib/authz";
import { describeDatabaseError, isMissingSchemaError } from "@/lib/prisma-errors";

const ItemSchema = z.object({
  productId: z.string().uuid().optional().nullable(),
  product_name: z.string().min(1),
  sku: z.string().optional().nullable(),
  quantity: z.coerce.number().positive(),
  unit: z.string().optional().nullable(),
});

const CreateOrderSchema = z.object({
  accountId: z.string().uuid().optional().nullable(),
  partnerId: z.string().uuid().optional().nullable(),
  order_number: z.string().min(1),
  status: z.enum([
    "DRAFT",
    "SUBMITTED",
    "CONFIRMED",
    "IN_PRODUCTION",
    "QC_PENDING",
    "QC_HOLD",
    "READY_FOR_DISPATCH",
    "PARTIALLY_DISPATCHED",
    "DELIVERED",
    "CANCELLED",
  ]).default("DRAFT"),
  order_date: z.string().optional().nullable(),
  expected_dispatch_date: z.string().optional().nullable(),
  manufacturer_account_id: z.string().uuid().optional().nullable(),
  source_enquiry_id: z.string().uuid().optional().nullable(),
  assigned_to_user: z.string().uuid().optional().nullable(),
  remarks: z.string().optional().nullable(),
  items: z.array(ItemSchema).default([]),
});

export type CreateOrderInput = z.input<typeof CreateOrderSchema>;

export async function createOrder(input: CreateOrderInput) {
  let user;
  try {
    user = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return { success: false as const, error: "Unauthorized" };
    throw e;
  }

  const parsed = CreateOrderSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false as const, error: "Invalid input", issues: parsed.error.flatten() };
  }
  const data = parsed.data;

  try {
    const db = prismadb as any;
    if (!db.crm_Orders?.create) {
      return { success: false as const, migrationRequired: true as const, error: "Orders schema not migrated yet (crm_Orders model unavailable)." };
    }

    const order = await db.crm_Orders.create({
      data: {
        order_number: data.order_number,
        status: data.status,
        accountId: data.accountId ?? null,
        partnerId: data.partnerId ?? null,
        manufacturer_account_id: data.manufacturer_account_id ?? null,
        source_enquiry_id: data.source_enquiry_id ?? null,
        assigned_to: data.assigned_to_user ?? null,
        order_date: data.order_date ? new Date(data.order_date) : null,
        expected_dispatch_date: data.expected_dispatch_date ? new Date(data.expected_dispatch_date) : null,
        remarks: data.remarks ?? null,
        createdBy: user.id,
        updatedBy: user.id,
        items: data.items.length
          ? {
              create: data.items.map((it) => ({
                productId: it.productId ?? null,
                product_name: it.product_name,
                sku: it.sku ?? null,
                quantity: it.quantity,
                unit: it.unit ?? null,
              })),
            }
          : undefined,
        stage_history: {
          create: {
            stage: "ORDER_CONFIRMED",
            status: data.status === "DRAFT" ? "NOT_STARTED" : "IN_PROGRESS",
            notes: "Initial order record created",
            changed_by: user.id,
            changed_at: new Date(),
          },
        },
      },
      select: { id: true, order_number: true },
    });

    revalidatePath("/crm/orders");
    return { success: true as const, data: order };
  } catch (err) {
    if (isMissingSchemaError(err)) {
      return { success: false as const, migrationRequired: true as const, error: "Orders schema not migrated yet. Apply the pending Prisma migrations before creating orders." };
    }
    console.error("[CREATE_ORDER]", err);
    return { success: false as const, error: describeDatabaseError(err, "Failed to create order") };
  }
}
