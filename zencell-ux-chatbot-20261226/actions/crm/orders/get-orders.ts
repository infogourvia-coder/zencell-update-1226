"use server";
import { cache } from "react";
import { prismadb } from "@/lib/prisma";
import { serializeDecimalsList } from "@/lib/serialize-decimals";
import { requireAuthenticated, AuthenticationError } from "@/lib/authz";
import { isMissingSchemaError } from "@/lib/prisma-errors";

export const getOrders = cache(async () => {
  try {
    await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return { data: [], migrationRequired: false, authError: true as const };
    throw e;
  }

  try {
    const db = prismadb as any;
    if (!db.crm_Orders?.findMany) {
      return { data: [], migrationRequired: true as const };
    }
    const rows = await db.crm_Orders.findMany({
      include: {
        account: { select: { id: true, name: true } },
        partner: { select: { id: true, name: true, type: true } },
        manufacturer_account: { select: { id: true, name: true } },
        items: true,
        manufacturing_batches: { select: { id: true, batch_number: true, qc_status: true } },
        dispatches: { select: { id: true, dispatch_number: true, status: true, dispatch_date: true } },
        _count: { select: { items: true, manufacturing_batches: true, dispatches: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return { data: serializeDecimalsList(rows), migrationRequired: false as const };
  } catch (err) {
    if (isMissingSchemaError(err)) {
      return { data: [], migrationRequired: true as const };
    }
    console.error("[GET_ORDERS]", err);
    throw err;
  }
});
