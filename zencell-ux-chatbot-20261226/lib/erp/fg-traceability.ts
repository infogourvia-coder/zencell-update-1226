import Decimal from "decimal.js";

export interface FgLedgerEntryInput {
  qtyDelta: Decimal | number | string;
  allocatedDelta: Decimal | number | string;
}

export interface FgBalance {
  onHand: Decimal;
  allocated: Decimal;
  available: Decimal;
}

export function computeFgBalance(entries: FgLedgerEntryInput[]): FgBalance {
  let onHand = new Decimal(0);
  let allocated = new Decimal(0);
  for (const e of entries) {
    onHand = onHand.plus(e.qtyDelta);
    allocated = allocated.plus(e.allocatedDelta);
  }
  onHand = onHand.toDecimalPlaces(3, Decimal.ROUND_HALF_UP);
  allocated = allocated.toDecimalPlaces(3, Decimal.ROUND_HALF_UP);
  return {
    onHand,
    allocated,
    available: Decimal.max(0, onHand.minus(allocated)).toDecimalPlaces(3, Decimal.ROUND_HALF_UP),
  };
}

export interface PartialDispatchCheckInput {
  fgOnHand: Decimal | number | string;
  dispatchQty: Decimal | number | string;
  orderedQtyForSo?: Decimal | number | string | null;
  alreadyDispatchedForSo?: Decimal | number | string | null;
}

/**
 * Allows partial dispatch while strictly blocking over-dispatch against BOTH
 * Finished Goods physical stock and the Sales Order ordered quantity.
 */
export function validateFgDispatch(
  input: PartialDispatchCheckInput
): { ok: true; nextOrderStatus: "PARTIALLY_DISPATCHED" | "DISPATCHED" } | { ok: false; error: string } {
  const onHand = new Decimal(input.fgOnHand);
  const qty = new Decimal(input.dispatchQty);

  if (!qty.isFinite() || qty.lte(0)) {
    return { ok: false, error: "Dispatch quantity must be greater than zero." };
  }
  if (qty.gt(onHand)) {
    return {
      ok: false,
      error: `Over-dispatch blocked: FG on-hand is ${onHand.toFixed(3)}, cannot dispatch ${qty.toFixed(3)}.`,
    };
  }

  if (input.orderedQtyForSo !== null && input.orderedQtyForSo !== undefined) {
    const ordered = new Decimal(input.orderedQtyForSo);
    const already = new Decimal(input.alreadyDispatchedForSo ?? 0);
    const cumulative = already.plus(qty).toDecimalPlaces(3, Decimal.ROUND_HALF_UP);
    if (ordered.gt(0) && cumulative.gt(ordered)) {
      const remaining = Decimal.max(0, ordered.minus(already)).toDecimalPlaces(3, Decimal.ROUND_HALF_UP);
      return {
        ok: false,
        error: `Over-dispatch blocked against Sales Order: remaining balance is ${remaining.toFixed(3)}, cannot dispatch ${qty.toFixed(3)}.`,
      };
    }
    return {
      ok: true,
      nextOrderStatus: ordered.gt(0) && cumulative.lt(ordered) ? "PARTIALLY_DISPATCHED" : "DISPATCHED",
    };
  }

  return { ok: true, nextOrderStatus: "DISPATCHED" };
}

/**
 * Neutralizes CSV formula injection (OWASP: leading =, +, -, @, tab, CR).
 */
export function neutralizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  const needsPrefix = /^[=+\-@\t\r]/.test(str);
  const safe = needsPrefix ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCsvDocument(headers: string[], rows: Array<Array<unknown>>): string {
  const headerLine = headers.map((h) => neutralizeCsvCell(h)).join(",");
  const bodyLines = rows.map((row) => row.map((cell) => neutralizeCsvCell(cell)).join(","));
  return [headerLine, ...bodyLines].join("\r\n");
}

export interface TraceMaterialNode {
  source: "MANUFACTURING_ISSUE" | "PACKING_PM";
  materialCode: string;
  materialName: string;
  materialKind: string;
  internalLotNumber: string;
  supplierLotNumber: string | null;
  supplierName: string | null;
  grnNumber: string | null;
  qtyUsed: string;
  uomCode: string;
}

export interface TraceDispatchNode {
  dispatchNumber: string;
  orderNumber: string;
  customerName: string | null;
  quantity: string;
  unit: string | null;
  invoiceRef: string | null;
  dispatchDate: string | null;
  deliveredDate: string | null;
  status: string | null;
}

export interface BackwardTraceReport {
  batchNumber: string;
  productName: string | null;
  qaDisposition: string;
  plannedQty: string | null;
  producedQty: string | null;
  materials: TraceMaterialNode[];
  packingBatches: Array<{
    packingBatchNumber: string;
    actualPacks: string;
    packSize: string | null;
    artworkVersion: string | null;
    qaStatus: string;
  }>;
  dispatches: TraceDispatchNode[];
}

export interface ForwardTraceReport {
  internalLotNumber: string;
  supplierLotNumber: string | null;
  supplierName: string | null;
  materialCode: string;
  materialName: string;
  grnNumber: string | null;
  receivedQty: string;
  batches: Array<{
    batchNumber: string;
    qtyIssued: string;
    qtyConsumed: string;
    qaDisposition: string;
    packingBatches: Array<{ packingBatchNumber: string; actualPacks: string; qaStatus: string }>;
    customers: Array<{
      customerName: string | null;
      orderNumber: string;
      dispatchNumber: string;
      quantity: string;
      invoiceRef: string | null;
    }>;
  }>;
}
