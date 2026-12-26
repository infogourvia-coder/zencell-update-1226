import Decimal from "decimal.js";

export type UomLike = {
  code: string;
  dimension: string;
  factorToBase: Decimal | number | string;
};

export class IncompatibleUomError extends Error {
  constructor(fromCode: string, fromDim: string, toCode: string, toDim: string) {
    super(`Cannot convert between incompatible units: ${fromCode} (${fromDim}) and ${toCode} (${toDim}).`);
    this.name = "IncompatibleUomError";
  }
}

/**
 * Explicit unit conversion using Decimal math. Blocks cross-dimension conversions.
 */
export function convertQuantity(
  quantity: Decimal | number | string,
  fromUom: UomLike,
  toUom: UomLike
): Decimal {
  if (fromUom.dimension !== toUom.dimension) {
    throw new IncompatibleUomError(fromUom.code, fromUom.dimension, toUom.code, toUom.dimension);
  }
  const qty = new Decimal(quantity);
  if (!qty.isFinite()) {
    throw new Error("Invalid quantity for conversion.");
  }
  if (fromUom.code === toUom.code) {
    return qty.toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
  }
  const fromFactor = new Decimal(fromUom.factorToBase);
  const toFactor = new Decimal(toUom.factorToBase);
  if (toFactor.lte(0) || fromFactor.lte(0)) {
    throw new Error("Unit conversion factors must be positive.");
  }
  return qty.mul(fromFactor).div(toFactor).toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
}

export type StockTxnType =
  | "RECEIPT"
  | "RESERVE"
  | "UNRESERVE"
  | "ISSUE"
  | "RETURN"
  | "REJECT"
  | "WASTAGE"
  | "ADJUSTMENT";

/**
 * Computes signed (qtyDelta, reservedDelta) for an append-only stock ledger entry.
 */
export function computeLedgerDeltas(
  txnType: StockTxnType,
  rawQty: Decimal | number | string
): { qtyDelta: Decimal; reservedDelta: Decimal } {
  const qty = new Decimal(rawQty);
  if (!qty.isFinite() || qty.isZero()) {
    throw new Error("Movement quantity must be a non-zero number.");
  }
  if (txnType !== "ADJUSTMENT" && qty.lt(0)) {
    throw new Error(`Quantity for ${txnType} must be positive.`);
  }
  const abs = qty.abs().toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
  switch (txnType) {
    case "RECEIPT":
    case "RETURN":
      return { qtyDelta: abs, reservedDelta: new Decimal(0) };
    case "RESERVE":
      return { qtyDelta: new Decimal(0), reservedDelta: abs };
    case "UNRESERVE":
      return { qtyDelta: new Decimal(0), reservedDelta: abs.neg() };
    case "ISSUE":
    case "REJECT":
    case "WASTAGE":
      return { qtyDelta: abs.neg(), reservedDelta: new Decimal(0) };
    case "ADJUSTMENT":
      return { qtyDelta: qty.toDecimalPlaces(4, Decimal.ROUND_HALF_UP), reservedDelta: new Decimal(0) };
  }
}

export type LotBalance = {
  onHand: Decimal;
  reserved: Decimal;
  available: Decimal;
};

export function computeLotBalance(
  entries: Array<{ qtyDelta: Decimal | number | string; reservedDelta: Decimal | number | string }>
): LotBalance {
  let onHand = new Decimal(0);
  let reserved = new Decimal(0);
  for (const e of entries) {
    onHand = onHand.plus(e.qtyDelta);
    reserved = reserved.plus(e.reservedDelta);
  }
  onHand = onHand.toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
  reserved = reserved.toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
  return {
    onHand,
    reserved,
    available: onHand.minus(reserved).toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
  };
}

/**
 * Validates that applying a ledger movement will never produce negative stock
 * or over-reserve beyond physical on-hand stock.
 */
export function validateStockMovement(
  current: LotBalance,
  deltas: { qtyDelta: Decimal; reservedDelta: Decimal }
): { ok: true; next: LotBalance } | { ok: false; error: string } {
  const nextOnHand = current.onHand.plus(deltas.qtyDelta).toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
  const nextReserved = current.reserved.plus(deltas.reservedDelta).toDecimalPlaces(4, Decimal.ROUND_HALF_UP);

  if (nextOnHand.lt(0)) {
    return {
      ok: false,
      error: `Insufficient stock: on-hand is ${current.onHand.toFixed(4)}, cannot deduct ${deltas.qtyDelta.abs().toFixed(4)}.`,
    };
  }
  if (nextReserved.lt(0)) {
    return {
      ok: false,
      error: `Cannot unreserve ${deltas.reservedDelta.abs().toFixed(4)} when only ${current.reserved.toFixed(4)} is reserved.`,
    };
  }
  if (nextReserved.gt(nextOnHand)) {
    return {
      ok: false,
      error: `Cannot reserve above on-hand stock (${nextOnHand.toFixed(4)}).`,
    };
  }
  return {
    ok: true,
    next: {
      onHand: nextOnHand,
      reserved: nextReserved,
      available: nextOnHand.minus(nextReserved).toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
    },
  };
}

export function canEditFormulation(status: string): boolean {
  return status === "DRAFT" || status === "IN_REVIEW";
}

export type OpeningStockImportRow = {
  rowNumber: number;
  material_code: string;
  internal_lot_number: string;
  supplier_lot_number: string | null;
  supplier_code: string | null;
  quantity: string;
  uom_code: string;
  mfg_date: string | null;
  expiry_date: string | null;
  storage_location: string | null;
  coa_ref: string | null;
  qcStatus: "QC_PENDING";
};

export function validateOpeningStockRows(
  rawRows: Record<string, string>[]
): {
  valid: OpeningStockImportRow[];
  errors: Array<{ rowNumber: number; message: string }>;
} {
  const valid: OpeningStockImportRow[] = [];
  const errors: Array<{ rowNumber: number; message: string }> = [];
  const seenLots = new Set<string>();

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 2; // header is row 1
    const materialCode = (raw.material_code || raw.MATERIAL_CODE || "").trim().toUpperCase();
    const internalLot = (raw.internal_lot_number || raw.lot_number || raw.LOT_NUMBER || "").trim();
    const qtyStr = (raw.quantity || raw.qty || raw.QUANTITY || "").trim();
    const uomCode = (raw.uom_code || raw.uom || raw.UOM || "").trim().toUpperCase();

    if (!materialCode) {
      errors.push({ rowNumber, message: "Missing material_code." });
      return;
    }
    if (!internalLot) {
      errors.push({ rowNumber, message: "Missing internal_lot_number." });
      return;
    }
    if (seenLots.has(internalLot)) {
      errors.push({ rowNumber, message: `Duplicate internal_lot_number "${internalLot}" in file.` });
      return;
    }
    let qtyDec: Decimal;
    try {
      qtyDec = new Decimal(qtyStr);
      if (!qtyDec.isFinite() || qtyDec.lte(0)) throw new Error("non-positive");
    } catch {
      errors.push({ rowNumber, message: `Invalid quantity "${qtyStr}".` });
      return;
    }
    if (!uomCode) {
      errors.push({ rowNumber, message: "Missing uom_code." });
      return;
    }

    seenLots.add(internalLot);
    valid.push({
      rowNumber,
      material_code: materialCode,
      internal_lot_number: internalLot,
      supplier_lot_number: (raw.supplier_lot_number || "").trim() || null,
      supplier_code: (raw.supplier_code || "").trim().toUpperCase() || null,
      quantity: qtyDec.toFixed(4),
      uom_code: uomCode,
      mfg_date: (raw.mfg_date || "").trim() || null,
      expiry_date: (raw.expiry_date || "").trim() || null,
      storage_location: (raw.storage_location || "").trim() || null,
      coa_ref: (raw.coa_ref || "").trim() || null,
      // Imported lots ALWAYS start as QC_PENDING (never auto-approved)
      qcStatus: "QC_PENDING",
    });
  });

  return { valid, errors };
}
