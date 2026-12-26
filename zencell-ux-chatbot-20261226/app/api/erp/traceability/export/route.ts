import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getBackwardTrace } from "@/actions/erp/dispatch-trace";
import { buildCsvDocument } from "@/lib/erp/fg-traceability";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const batchId = searchParams.get("batchId");
  const format = (searchParams.get("format") || "csv").toLowerCase();

  if (!batchId) {
    return NextResponse.json({ error: "batchId is required" }, { status: 400 });
  }

  const trace = await getBackwardTrace(batchId);
  if (!trace.ok) {
    return NextResponse.json({ error: trace.error }, { status: trace.error === "Unauthorized" ? 401 : trace.error === "Forbidden" ? 403 : 404 });
  }

  const data = trace.data;
  const headers = [
    "Section",
    "Batch / Pack #",
    "Code / Order #",
    "Name / Customer",
    "Lot / Invoice",
    "Supplier / Transporter",
    "GRN / Status",
    "Qty",
    "Unit",
  ];
  const rows: Array<Array<unknown>> = [
    ...data.materials.map((m) => [
      m.source,
      data.batchNumber,
      m.materialCode,
      m.materialName,
      m.supplierLotNumber || m.internalLotNumber,
      m.supplierName || "",
      m.grnNumber || "",
      m.qtyUsed,
      m.uomCode,
    ]),
    ...data.packingBatches.map((pb) => [
      "PACKING",
      pb.packingBatchNumber,
      pb.artworkVersion || "",
      pb.packSize || "",
      "",
      "",
      pb.qaStatus,
      pb.actualPacks,
      "PACKS",
    ]),
    ...data.dispatches.map((d) => [
      "DISPATCH",
      d.dispatchNumber,
      d.orderNumber,
      d.customerName || "",
      d.invoiceRef || "",
      "",
      d.status || "",
      d.quantity,
      d.unit || "",
    ]),
  ];

  const safeBatchFile = data.batchNumber.replace(/[^a-zA-Z0-9_-]/g, "_");

  if (format === "xlsx") {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Batch Traceability");
    sheet.addRow(headers);
    for (const r of rows) {
      sheet.addRow(r.map((v) => (v === null || v === undefined ? "" : String(v))));
    }
    const buf = await workbook.xlsx.writeBuffer();
    return new NextResponse(buf as ArrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="trace-${safeBatchFile}.xlsx"`,
      },
    });
  }

  const csv = buildCsvDocument(headers, rows);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="trace-${safeBatchFile}.csv"`,
    },
  });
}
