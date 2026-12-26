import { neutralizeCsvCell } from "@/lib/erp/fg-traceability";
import type { ChartDataPoint } from "./types";

function escapeCSV(value: string | number): string {
  return neutralizeCsvCell(value);
}

export function generateCSV(data: ChartDataPoint[], headers: string[]): string {
  const headerRow = headers.map((h) => neutralizeCsvCell(h)).join(",");
  if (data.length === 0) return headerRow;
  const rows = data.map((row) => [escapeCSV(row.name), escapeCSV(row.Number)].join(","));
  return [headerRow, ...rows].join("\n");
}
