import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getExecutiveOperationsReport } from "@/actions/reports/executive-dashboard";
import { buildCsvDocument } from "@/lib/erp/fg-traceability";
import type { ReportDateRangeKey } from "@/lib/reports/executive-metrics";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const rawRange = (searchParams.get("range") || "today") as ReportDateRangeKey;
  const range: ReportDateRangeKey = ["today", "7d", "30d", "all"].includes(rawRange)
    ? rawRange
    : "today";
  const format = (searchParams.get("format") || "csv").toLowerCase();

  const res = await getExecutiveOperationsReport(range);
  if (res.state !== "ok") {
    return NextResponse.json(
      { error: res.state === "migrationRequired" ? "Pending migrations" : res.error },
      { status: res.state === "error" && res.error === "Unauthorized" ? 401 : res.state === "error" && res.error === "Forbidden" ? 403 : 500 }
    );
  }

  const headers = ["Category", "Metric", "Count", "Drill-down Route", "Currency Breakdown"];
  const rows = res.data.metrics.map((m) => [
    m.category,
    m.label,
    m.count,
    m.drillDownHref,
    m.currencyBreakdown
      ? m.currencyBreakdown.map((c) => `${c.currency} ${c.total}`).join(" | ")
      : "",
  ]);

  if (format === "xlsx") {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Operations Report");
    ws.addRow(headers);
    for (const r of rows) {
      ws.addRow(r.map((v) => String(v ?? "")));
    }
    const buf = await wb.xlsx.writeBuffer();
    return new NextResponse(buf as ArrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="operations-report-${range}.xlsx"`,
      },
    });
  }

  const csv = buildCsvDocument(headers, rows);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="operations-report-${range}.csv"`,
    },
  });
}
