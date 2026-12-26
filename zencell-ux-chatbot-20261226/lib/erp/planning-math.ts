import Decimal from "decimal.js";
import { convertQuantity, type UomLike } from "./stock-math";

export interface ScaleRequirementInput {
  bomQuantity: Decimal | number | string;
  bomUom: UomLike;
  stockUom: UomLike;
  standardBatchSize: Decimal | number | string;
  targetBatchSize: Decimal | number | string;
  batchCount: number;
  wastagePct: Decimal | number | string;
}

export interface ScaledRequirementResult {
  baseQty: Decimal;
  scaledQty: Decimal;
  wastagePct: Decimal;
  wastageQty: Decimal;
  requiredQty: Decimal;
}

/**
 * Scales a formulation BOM line for the planned batch size and count, converts
 * into the material's base stock UoM, and applies configured wastage %.
 *
 * Formula:
 *   scaledQty   = baseQtyInStockUom * (targetBatchSize / standardBatchSize) * batchCount
 *   wastageQty  = scaledQty * (wastagePct / 100)
 *   requiredQty = scaledQty + wastageQty
 */
export function scaleFormulaLineRequirement(
  input: ScaleRequirementInput
): ScaledRequirementResult {
  const stdSize = new Decimal(input.standardBatchSize);
  const tgtSize = new Decimal(input.targetBatchSize);
  const wastagePct = new Decimal(input.wastagePct);
  const batchCount = new Decimal(input.batchCount);

  if (!stdSize.isFinite() || stdSize.lte(0)) {
    throw new Error("Formula standard batch size must be positive.");
  }
  if (!tgtSize.isFinite() || tgtSize.lte(0)) {
    throw new Error("Planned batch size must be positive.");
  }
  if (!batchCount.isInteger() || batchCount.lte(0)) {
    throw new Error("Batch count must be a positive integer.");
  }
  if (!wastagePct.isFinite() || wastagePct.lt(0) || wastagePct.gt(100)) {
    throw new Error("Wastage percentage must be between 0 and 100.");
  }

  // Converts BOM qty into the material's stock UoM; throws IncompatibleUomError if mismatched.
  const baseQty = convertQuantity(input.bomQuantity, input.bomUom, input.stockUom);
  if (baseQty.lte(0)) {
    throw new Error("BOM line quantity must be positive.");
  }

  const scaleFactor = tgtSize.div(stdSize).mul(batchCount);
  const scaledQty = baseQty.mul(scaleFactor).toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
  const wastageQty = scaledQty
    .mul(wastagePct)
    .div(100)
    .toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
  const requiredQty = scaledQty.plus(wastageQty).toDecimalPlaces(4, Decimal.ROUND_HALF_UP);

  return {
    baseQty,
    scaledQty,
    wastagePct: wastagePct.toDecimalPlaces(2, Decimal.ROUND_HALF_UP),
    wastageQty,
    requiredQty,
  };
}

export interface LotAvailabilityInput {
  id: string;
  internalLotNumber: string;
  qcStatus: string;
  expiryDate: Date | string | null;
  createdAt?: Date | string | null;
  onHand: Decimal | number | string;
  reserved: Decimal | number | string;
}

export function isLotExpired(
  expiryDate: Date | string | null | undefined,
  today: Date
): boolean {
  if (!expiryDate) return false;
  const exp = typeof expiryDate === "string" ? new Date(expiryDate) : expiryDate;
  if (Number.isNaN(exp.getTime())) return true;
  // Compare UTC date-start against start-of-today UTC to stay deterministic.
  const expDay = Date.UTC(exp.getUTCFullYear(), exp.getUTCMonth(), exp.getUTCDate());
  const todayDay = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return expDay < todayDay;
}

export interface MaterialAvailabilitySummary {
  approvedOnHand: Decimal;
  approvedReserved: Decimal;
  availableStock: Decimal;
  qcPendingOnHand: Decimal;
  holdOrRejectedOnHand: Decimal;
  expiredOnHand: Decimal;
}

/**
 * Only APPROVED, unexpired lots contribute to `availableStock`.
 * QC_PENDING, HOLD, REJECTED, and expired stock are tracked separately and
 * NEVER count as available for production.
 */
export function computeAvailableApprovedStock(
  lots: LotAvailabilityInput[],
  today: Date = new Date()
): MaterialAvailabilitySummary {
  let approvedOnHand = new Decimal(0);
  let approvedReserved = new Decimal(0);
  let qcPendingOnHand = new Decimal(0);
  let holdOrRejectedOnHand = new Decimal(0);
  let expiredOnHand = new Decimal(0);

  for (const lot of lots) {
    const onHand = new Decimal(lot.onHand);
    const reserved = new Decimal(lot.reserved);
    if (onHand.lte(0)) continue;

    if (isLotExpired(lot.expiryDate, today)) {
      expiredOnHand = expiredOnHand.plus(onHand);
      continue;
    }

    if (lot.qcStatus === "APPROVED") {
      approvedOnHand = approvedOnHand.plus(onHand);
      approvedReserved = approvedReserved.plus(reserved);
    } else if (lot.qcStatus === "QC_PENDING") {
      qcPendingOnHand = qcPendingOnHand.plus(onHand);
    } else {
      holdOrRejectedOnHand = holdOrRejectedOnHand.plus(onHand);
    }
  }

  const available = Decimal.max(0, approvedOnHand.minus(approvedReserved));
  return {
    approvedOnHand: approvedOnHand.toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
    approvedReserved: approvedReserved.toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
    availableStock: available.toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
    qcPendingOnHand: qcPendingOnHand.toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
    holdOrRejectedOnHand: holdOrRejectedOnHand.toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
    expiredOnHand: expiredOnHand.toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
  };
}

export interface ShortageSummary {
  requiredQty: Decimal;
  availableStock: Decimal;
  shortageQty: Decimal;
  openPoQty: Decimal;
  netShortageAfterOpenPo: Decimal;
}

/**
 * Computes material shortage against approved unexpired available stock only.
 * Open PO quantity is returned separately and does NOT mask real shortage.
 */
export function computeShortageSummary(params: {
  requiredQty: Decimal | number | string;
  availableStock: Decimal | number | string;
  openPoQty: Decimal | number | string;
}): ShortageSummary {
  const required = new Decimal(params.requiredQty).toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
  const available = Decimal.max(0, new Decimal(params.availableStock)).toDecimalPlaces(
    4,
    Decimal.ROUND_HALF_UP
  );
  const openPo = Decimal.max(0, new Decimal(params.openPoQty)).toDecimalPlaces(
    4,
    Decimal.ROUND_HALF_UP
  );
  const shortage = Decimal.max(0, required.minus(available)).toDecimalPlaces(
    4,
    Decimal.ROUND_HALF_UP
  );
  const netAfterPo = Decimal.max(0, shortage.minus(openPo)).toDecimalPlaces(
    4,
    Decimal.ROUND_HALF_UP
  );

  return {
    requiredQty: required,
    availableStock: available,
    shortageQty: shortage,
    openPoQty: openPo,
    netShortageAfterOpenPo: netAfterPo,
  };
}

export interface FefoAllocation {
  lotId: string;
  internalLotNumber: string;
  expiryDate: string | null;
  allocateQty: Decimal;
  availableBefore: Decimal;
}

/**
 * Suggests lot reservations in First-Expiry-First-Out (FEFO) order across
 * APPROVED, unexpired lots with positive available quantity.
 */
export function suggestFefoAllocations(
  requiredQty: Decimal | number | string,
  lots: LotAvailabilityInput[],
  today: Date = new Date()
): { allocations: FefoAllocation[]; allocatedTotal: Decimal; remainingQty: Decimal } {
  let remaining = Decimal.max(0, new Decimal(requiredQty)).toDecimalPlaces(
    4,
    Decimal.ROUND_HALF_UP
  );

  const eligible = lots
    .filter((l) => l.qcStatus === "APPROVED" && !isLotExpired(l.expiryDate, today))
    .map((l) => {
      const avail = Decimal.max(0, new Decimal(l.onHand).minus(l.reserved)).toDecimalPlaces(
        4,
        Decimal.ROUND_HALF_UP
      );
      const expTime = l.expiryDate
        ? new Date(l.expiryDate).getTime()
        : Number.POSITIVE_INFINITY;
      const createdTime = l.createdAt ? new Date(l.createdAt).getTime() : 0;
      return { lot: l, avail, expTime, createdTime };
    })
    .filter((x) => x.avail.gt(0))
    .sort((a, b) => {
      if (a.expTime !== b.expTime) return a.expTime - b.expTime;
      return a.createdTime - b.createdTime;
    });

  const allocations: FefoAllocation[] = [];
  let allocatedTotal = new Decimal(0);

  for (const item of eligible) {
    if (remaining.lte(0)) break;
    const take = Decimal.min(remaining, item.avail).toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
    if (take.gt(0)) {
      allocations.push({
        lotId: item.lot.id,
        internalLotNumber: item.lot.internalLotNumber,
        expiryDate: item.lot.expiryDate
          ? new Date(item.lot.expiryDate).toISOString()
          : null,
        allocateQty: take,
        availableBefore: item.avail,
      });
      allocatedTotal = allocatedTotal.plus(take);
      remaining = remaining.minus(take);
    }
  }

  return {
    allocations,
    allocatedTotal: allocatedTotal.toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
    remainingQty: remaining.toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
  };
}

export interface PoLineMathInput {
  orderedQty: Decimal | number | string;
  unitRate: Decimal | number | string;
  taxPct?: Decimal | number | string | null;
}

export function computePurchaseOrderTotals(lines: PoLineMathInput[]) {
  let subtotal = new Decimal(0);
  let taxTotal = new Decimal(0);

  const computedLines = lines.map((line) => {
    const qty = new Decimal(line.orderedQty);
    const rate = new Decimal(line.unitRate);
    const taxPct = new Decimal(line.taxPct ?? 0);
    if (!qty.isFinite() || qty.lte(0)) throw new Error("PO line quantity must be positive.");
    if (!rate.isFinite() || rate.lt(0)) throw new Error("PO line rate cannot be negative.");
    if (!taxPct.isFinite() || taxPct.lt(0) || taxPct.gt(100)) {
      throw new Error("PO line tax % must be between 0 and 100.");
    }
    const lineSubtotal = qty.mul(rate).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    const lineTax = lineSubtotal
      .mul(taxPct)
      .div(100)
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    const lineTotal = lineSubtotal.plus(lineTax).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    subtotal = subtotal.plus(lineSubtotal);
    taxTotal = taxTotal.plus(lineTax);
    return {
      orderedQty: qty.toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
      unitRate: rate.toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
      taxPct: taxPct.toDecimalPlaces(2, Decimal.ROUND_HALF_UP),
      lineSubtotal,
      lineTax,
      lineTotal,
    };
  });

  const roundedSub = subtotal.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const roundedTax = taxTotal.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  return {
    lines: computedLines,
    subtotal: roundedSub,
    taxTotal: roundedTax,
    grandTotal: roundedSub.plus(roundedTax).toDecimalPlaces(2, Decimal.ROUND_HALF_UP),
  };
}

export function validatePartialReceipt(params: {
  orderedQty: Decimal | number | string;
  alreadyReceivedQty: Decimal | number | string;
  receiptQty: Decimal | number | string;
}): { ok: true; newTotalReceived: Decimal; pendingAfter: Decimal } | { ok: false; error: string } {
  const ordered = new Decimal(params.orderedQty);
  const already = new Decimal(params.alreadyReceivedQty);
  const incoming = new Decimal(params.receiptQty);

  if (!incoming.isFinite() || incoming.lte(0)) {
    return { ok: false, error: "Receipt quantity must be greater than zero." };
  }
  const newTotal = already.plus(incoming).toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
  if (newTotal.gt(ordered)) {
    const remaining = Decimal.max(0, ordered.minus(already)).toDecimalPlaces(
      4,
      Decimal.ROUND_HALF_UP
    );
    return {
      ok: false,
      error: `Over-receipt blocked: remaining ordered quantity is ${remaining.toFixed(4)}.`,
    };
  }
  return {
    ok: true,
    newTotalReceived: newTotal,
    pendingAfter: ordered.minus(newTotal).toDecimalPlaces(4, Decimal.ROUND_HALF_UP),
  };
}

export function derivePoStatusFromLines(
  lines: Array<{ orderedQty: Decimal | number | string; receivedQty: Decimal | number | string }>,
  currentStatus: string
): "RECEIVED" | "PARTIALLY_RECEIVED" | string {
  if (lines.length === 0) return currentStatus;
  let allReceived = true;
  let anyReceived = false;
  for (const line of lines) {
    const ordered = new Decimal(line.orderedQty);
    const received = new Decimal(line.receivedQty);
    if (received.gt(0)) anyReceived = true;
    if (received.lt(ordered)) allReceived = false;
  }
  if (allReceived && anyReceived) return "RECEIVED";
  if (anyReceived) return "PARTIALLY_RECEIVED";
  return currentStatus;
}

export const OPEN_PO_STATUSES = ["APPROVED", "ISSUED", "PARTIALLY_RECEIVED"] as const;
