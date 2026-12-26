import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";

export async function GET() {
  try {
    await requireRole(["admin"]);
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
  const sheet = workbook.addWorksheet("Staff");

  sheet.columns = [
    { header: "name", key: "name", width: 22 },
    { header: "email", key: "email", width: 28 },
    { header: "whatsapp_number", key: "whatsapp_number", width: 18 },
    { header: "department", key: "department", width: 16 },
    { header: "designation", key: "designation", width: 22 },
    { header: "reports_to_email", key: "reports_to_email", width: 28 },
    { header: "role", key: "role", width: 12 },
    { header: "active", key: "active", width: 10 },
    { header: "whatsapp_consent", key: "whatsapp_consent", width: 18 },
  ];

  sheet.addRow({
    name: "Sample Staff",
    email: "staff@example.com",
    whatsapp_number: "+919876543210",
    department: "PRODUCTION",
    designation: "Line Supervisor",
    reports_to_email: "manager@example.com",
    role: "user",
    active: "yes",
    whatsapp_consent: "yes",
  });

  sheet.getRow(1).font = { bold: true };

  const buffer = await workbook.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="zencell-staff-template.xlsx"',
      "Cache-Control": "no-store",
    },
  });
}
