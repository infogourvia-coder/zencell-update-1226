export const NUMBER_SERIES_KEYS = [
  "QUOTATION",
  "SALES_ORDER",
  "PURCHASE_ORDER",
  "GRN",
  "BATCH",
  "DISPATCH",
  "PRODUCTION_PLAN",
  "PRODUCTION_ORDER",
  "REQUISITION",
  "PACKING_BATCH",
  "DEVIATION",
  "CAPA",
  "INSPECTION",
] as const;

export type NumberSeriesKey = (typeof NUMBER_SERIES_KEYS)[number];

export type ResetPolicy = "YEARLY" | "NONE";

export const DEFAULT_NUMBER_SERIES: Record<
  NumberSeriesKey,
  { prefix: string; resetPolicy: ResetPolicy; padding: number; label: string }
> = {
  QUOTATION: { prefix: "QT", resetPolicy: "YEARLY", padding: 4, label: "Quotation" },
  SALES_ORDER: { prefix: "SO", resetPolicy: "YEARLY", padding: 4, label: "Sales Order" },
  PURCHASE_ORDER: { prefix: "PO", resetPolicy: "YEARLY", padding: 4, label: "Purchase Order" },
  GRN: { prefix: "GRN", resetPolicy: "YEARLY", padding: 4, label: "Goods Receipt (GRN)" },
  BATCH: { prefix: "BTH", resetPolicy: "YEARLY", padding: 4, label: "Manufacturing Batch" },
  DISPATCH: { prefix: "DSP", resetPolicy: "YEARLY", padding: 4, label: "Dispatch" },
  PRODUCTION_PLAN: { prefix: "PP", resetPolicy: "YEARLY", padding: 4, label: "Production Plan" },
  PRODUCTION_ORDER: { prefix: "PRO", resetPolicy: "YEARLY", padding: 4, label: "Production Order" },
  REQUISITION: { prefix: "MR", resetPolicy: "YEARLY", padding: 4, label: "Material Requisition" },
  PACKING_BATCH: { prefix: "PKB", resetPolicy: "YEARLY", padding: 4, label: "Packing Batch" },
  DEVIATION: { prefix: "DEV", resetPolicy: "YEARLY", padding: 4, label: "Deviation" },
  CAPA: { prefix: "CAPA", resetPolicy: "YEARLY", padding: 4, label: "CAPA" },
  INSPECTION: { prefix: "INS", resetPolicy: "YEARLY", padding: 4, label: "QC Inspection" },
};

export function formatSeriesNumber(params: {
  prefix: string;
  seq: number;
  padding: number;
  year?: number | null;
  resetPolicy: ResetPolicy;
}): string {
  const padded = String(Math.max(1, Math.floor(params.seq))).padStart(
    Math.max(1, Math.min(10, params.padding)),
    "0"
  );
  if (params.resetPolicy === "YEARLY" && params.year) {
    return `${params.prefix}-${params.year}-${padded}`;
  }
  return `${params.prefix}-${padded}`;
}

export const CONFIG_OPTION_CATEGORIES = [
  { key: "dosage_form", label: "Dosage Forms" },
  { key: "storage_condition", label: "Storage Conditions" },
  { key: "lost_reason", label: "Lost / Cancel Reasons" },
  { key: "pipeline_stage", label: "Pipeline Stages" },
  { key: "packing_type", label: "Packing Types" },
  { key: "qc_parameter_unit", label: "QC Parameter Units" },
] as const;
