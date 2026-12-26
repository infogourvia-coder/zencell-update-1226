import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { PRODUCT_TEMPLATE_COLUMNS } from "@/lib/product-import";

export async function GET() {
  try {
    await requireRole(["admin", "manager"]);
  } catch (e) {
    if (e instanceof AuthenticationError) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (e instanceof AuthorizationError) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    throw e;
  }

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Products");

  sheet.columns = PRODUCT_TEMPLATE_COLUMNS.map((col) => ({
    header: col,
    key: col,
    width: col === "description" || col === "short_description" ? 30 : 18,
  }));

  sheet.addRow({
    sku: "ZC-TAB-001",
    name: "Paracetamol 650mg Tablets",
    type: "PRODUCT",
    unit_price: 25,
    currency: "INR",
    category: "Tablets",
    composition: "Paracetamol IP 650mg",
    dosage_form: "Tablet",
    strength: "650mg",
    pack_size: "10x15 Blister",
    therapeutic_category: "Analgesic & Antipyretic",
    mrp: 45,
    ptr: 28,
    hsn_code: "30049099",
    schedule: "OTC",
    shelf_life: "36 months",
    tax_rate: 12,
    unit: "strip",
    short_description: "Quality analgesic and antipyretic tablet for B2B supply.",
    description: "Paracetamol IP 650mg tablets manufactured under quality-controlled conditions.",
    show_on_website: "yes",
  });

  sheet.getRow(1).font = { bold: true };

  const buffer = await workbook.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="zencell-products-template.xlsx"',
      "Cache-Control": "no-store",
    },
  });
}
