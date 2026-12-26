import Decimal from "decimal.js";
import { isLotExpired } from "./planning-math";

export interface IssueLotCheckInput {
  internalLotNumber: string;
  qcStatus: string;
  expiryDate: Date | string | null;
  onHand: Decimal | number | string;
  issueQty: Decimal | number | string;
}

/**
 * Server-side lot eligibility check for material issue.
 * Strictly blocks QC_PENDING, HOLD, REJECTED, expired, and insufficient-balance lots.
 */
export function validateLotForIssue(
  lot: IssueLotCheckInput,
  todayUtcMidnight: Date = new Date()
): { ok: true } | { ok: false; error: string } {
  const qty = new Decimal(lot.issueQty);
  if (!qty.isFinite() || qty.lte(0)) {
    return { ok: false, error: "Issue quantity must be greater than zero." };
  }
  if (lot.qcStatus === "QC_PENDING") {
    return {
      ok: false,
      error: `Lot ${lot.internalLotNumber} is QC_PENDING and cannot be issued to production.`,
    };
  }
  if (lot.qcStatus === "HOLD") {
    return {
      ok: false,
      error: `Lot ${lot.internalLotNumber} is on HOLD and cannot be issued to production.`,
    };
  }
  if (lot.qcStatus === "REJECTED") {
    return {
      ok: false,
      error: `Lot ${lot.internalLotNumber} is REJECTED and cannot be issued to production.`,
    };
  }
  if (lot.qcStatus !== "APPROVED") {
    return {
      ok: false,
      error: `Lot ${lot.internalLotNumber} is not APPROVED (status: ${lot.qcStatus}) and cannot be issued.`,
    };
  }
  if (isLotExpired(lot.expiryDate, todayUtcMidnight)) {
    return {
      ok: false,
      error: `Lot ${lot.internalLotNumber} is EXPIRED and cannot be issued to production.`,
    };
  }
  const onHand = new Decimal(lot.onHand);
  if (qty.gt(onHand)) {
    return {
      ok: false,
      error: `Insufficient on-hand balance in lot ${lot.internalLotNumber}: available ${onHand.toFixed(4)}, requested ${qty.toFixed(4)}.`,
    };
  }
  return { ok: true };
}

export interface ReconciliationInput {
  issuedQty: Decimal | number | string;
  consumedQty: Decimal | number | string;
  returnedQty: Decimal | number | string;
  wastageQty: Decimal | number | string;
  adjustedQty?: Decimal | number | string | null;
  varianceReason?: string | null;
  varianceApprovedBy?: string | null;
}

export interface ReconciliationResult {
  issuedQty: Decimal;
  accountedQty: Decimal;
  varianceQty: Decimal;
  balanced: boolean;
  canReconcile: boolean;
  error?: string;
}

/**
 * Evaluates material issue reconciliation:
 *   issued = consumed + returned + wastage + adjusted
 * OR requires an explained reason AND an authorized approver for any non-zero variance.
 */
export function evaluateReconciliation(input: ReconciliationInput): ReconciliationResult {
  const issued = new Decimal(input.issuedQty).toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
  const consumed = new Decimal(input.consumedQty).toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
  const returned = new Decimal(input.returnedQty).toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
  const wastage = new Decimal(input.wastageQty).toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
  const adjusted = new Decimal(input.adjustedQty ?? 0).toDecimalPlaces(4, Decimal.ROUND_HALF_UP);

  if (consumed.lt(0) || returned.lt(0) || wastage.lt(0)) {
    return {
      issuedQty: issued,
      accountedQty: new Decimal(0),
      varianceQty: issued,
      balanced: false,
      canReconcile: false,
      error: "Consumed, returned, and wastage quantities cannot be negative.",
    };
  }

  const accounted = consumed
    .plus(returned)
    .plus(wastage)
    .plus(adjusted)
    .toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
  const variance = issued.minus(accounted).toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
  const balanced = variance.isZero();

  if (balanced) {
    return {
      issuedQty: issued,
      accountedQty: accounted,
      varianceQty: variance,
      balanced: true,
      canReconcile: true,
    };
  }

  const hasReason = Boolean(input.varianceReason && input.varianceReason.trim().length > 0);
  const hasApprover = Boolean(input.varianceApprovedBy && input.varianceApprovedBy.trim().length > 0);

  if (!hasReason) {
    return {
      issuedQty: issued,
      accountedQty: accounted,
      varianceQty: variance,
      balanced: false,
      canReconcile: false,
      error: `Unexplained variance of ${variance.toFixed(4)}. Provide a variance reason before reconciling.`,
    };
  }
  if (!hasApprover) {
    return {
      issuedQty: issued,
      accountedQty: accounted,
      varianceQty: variance,
      balanced: false,
      canReconcile: false,
      error: `Variance of ${variance.toFixed(4)} requires approval from an authorized reviewer before reconciling.`,
    };
  }

  return {
    issuedQty: issued,
    accountedQty: accounted,
    varianceQty: variance,
    balanced: false,
    canReconcile: true,
  };
}

export function computeBatchYieldPct(
  plannedQty: Decimal | number | string | null | undefined,
  producedQty: Decimal | number | string | null | undefined
): Decimal | null {
  if (plannedQty === null || plannedQty === undefined || producedQty === null || producedQty === undefined) {
    return null;
  }
  const planned = new Decimal(plannedQty);
  const produced = new Decimal(producedQty);
  if (!planned.isFinite() || planned.lte(0) || !produced.isFinite() || produced.lt(0)) {
    return null;
  }
  return produced.div(planned).mul(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function deriveMrStatusFromLines(
  lines: Array<{ requestedQty: Decimal | number | string; issuedQty: Decimal | number | string }>,
  currentStatus: string
): "ISSUED" | "PARTIALLY_ISSUED" | string {
  if (lines.length === 0) return currentStatus;
  let allIssued = true;
  let anyIssued = false;
  for (const line of lines) {
    const req = new Decimal(line.requestedQty);
    const iss = new Decimal(line.issuedQty);
    if (iss.gt(0)) anyIssued = true;
    if (iss.lt(req)) allIssued = false;
  }
  if (allIssued && anyIssued) return "ISSUED";
  if (anyIssued) return "PARTIALLY_ISSUED";
  return currentStatus;
}
