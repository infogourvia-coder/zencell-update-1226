"use server";
import { prismadb } from "@/lib/prisma";
import Papa from "papaparse";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";

export async function exportProducts(): Promise<{ csv: string; filename: string }> {
  try {
    await requireRole(["manager", "admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) throw new Error("Unauthorized");
    if (e instanceof AuthorizationError) throw new Error("Forbidden");
    throw e;
  }

  const products = await prismadb.crm_Products.findMany({
    where: { deletedAt: null },
    include: { category: true },
    orderBy: { createdAt: "desc" },
  });

  const rows = products.map((p) => ({
    name: p.name,
    sku: p.sku ?? "",
    type: p.type,
    status: p.status,
    category: p.category?.name ?? "",
    description: p.description ?? "",
    composition: p.composition ?? "",
    dosage_form: p.dosage_form ?? "",
    strength: p.strength ?? "",
    pack_size: p.pack_size ?? "",
    therapeutic_category: p.therapeutic_category ?? "",
    mrp: p.mrp?.toString() ?? "",
    ptr: p.ptr?.toString() ?? "",
    hsn_code: p.hsn_code ?? "",
    schedule: p.schedule ?? "",
    shelf_life: p.shelf_life ?? "",
    unit_price: p.unit_price?.toString() ?? "",
    unit_cost: p.unit_cost?.toString() ?? "",
    currency: p.currency ?? "",
    tax_rate: p.tax_rate?.toString() ?? "",
    unit: p.unit ?? "",
    is_recurring: p.is_recurring ? "true" : "false",
    billing_period: p.billing_period ?? "",
  }));

  const csv = Papa.unparse(rows, {
    columns: [
      "name","sku","type","status","category","description","composition","dosage_form","strength","pack_size","therapeutic_category","mrp","ptr","hsn_code","schedule","shelf_life","unit_price","unit_cost","currency","tax_rate","unit","is_recurring","billing_period",
    ],
  });
  const filename = `products-export-${new Date().toISOString().slice(0, 10)}.csv`;
  return { csv, filename };
}
