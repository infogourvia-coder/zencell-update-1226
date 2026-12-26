import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { APPROVAL_EXCEL_TEMPLATE_COLUMNS } from "@/lib/approvals";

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
  workbook.creator = "Zencell Healthcare CRM";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Product Approvals");
  sheet.columns = APPROVAL_EXCEL_TEMPLATE_COLUMNS.map((col) => ({
    header: col,
    key: col,
    width:
      col === "Composition" || col === "Remarks"
        ? 34
        : col === "Product Name" || col === "Manufacturing Licence Reference"
        ? 26
        : 20,
  }));

  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0B1F3A" },
  };
  sheet.getRow(1).alignment = { vertical: "middle", horizontal: "center" };
  sheet.getRow(1).height = 24;

  // Example row to guide admins
  sheet.addRow({
    "Product Code": "ZC-TAB-001",
    "Product Name": "Paracetamol 650 mg Tablets",
    "Brand Name": "Zencell Para 650",
    "Generic Name": "Paracetamol",
    Strength: "650 mg",
    "Dosage Form": "Tablet",
    "Pack Size": "10x15 Blister",
    Composition: "Paracetamol IP 650 mg",
    Manufacturer: "Zencell Healthcare",
    "Manufacturing Licence Reference": "G/25/XXXX",
    "Approval Reference Number": "APR-2026-001",
    "Approval Date": "2026-01-15",
    "Validity Date": "2029-01-14",
    "Approval Status": "PENDING",
    Remarks: "Sample row — replace with verified product approvals",
  });

  const guide = workbook.addWorksheet("Instructions");
  guide.columns = [
    { header: "Column", key: "col", width: 32 },
    { header: "Requirement", key: "req", width: 16 },
    { header: "Notes / Format", key: "note", width: 60 },
  ];
  guide.getRow(1).font = { bold: true };
  guide.addRows([
    { col: "Product Code", req: "Recommended", note: "Unique SKU / internal code. Duplicates are flagged in preview." },
    { col: "Product Name", req: "Recommended", note: "Commercial or approved product name." },
    { col: "Dosage Form", req: "Required", note: "Tablet, Capsule, Ointment, Veterinary, etc." },
    { col: "Composition", req: "Required", note: "Exact approved generic/API composition." },
    { col: "Approval Reference Number", req: "Recommended", note: "Official regulatory approval reference. Duplicates are flagged." },
    { col: "Approval Date", req: "Optional", note: "Format YYYY-MM-DD or DD/MM/YYYY." },
    { col: "Validity Date", req: "Optional", note: "Format YYYY-MM-DD or DD/MM/YYYY. Must be >= Approval Date." },
    { col: "Approval Status", req: "Optional", note: "PENDING, APPROVED, REJECTED, ON_HOLD, or DRAFT." },
    { col: "Safety Rule", req: "IMPORTANT", note: "All imported rows start as DRAFT & unverified. Only authorized admins can approve and publish them LIVE." },
  ]);

  const buffer = await workbook.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="zencell-product-approval-template.xlsx"',
      "Cache-Control": "no-store",
    },
  });
}
