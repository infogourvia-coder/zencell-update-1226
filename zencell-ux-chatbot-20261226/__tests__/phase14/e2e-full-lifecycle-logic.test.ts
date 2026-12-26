jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("@/lib/auth-server", () => ({ getSession: jest.fn() }));
jest.mock("@/lib/prisma", () => ({ prismadb: {} }));

import { computeQuotationTotals, isReasonRequiredForStage } from "@/lib/crm/pipeline";
import {
  computeLedgerDeltas,
  computeLotBalance,
  convertQuantity,
  validateStockMovement,
} from "@/lib/erp/stock-math";
import {
  computeAvailableApprovedStock,
  computePurchaseOrderTotals,
  computeShortageSummary,
  derivePoStatusFromLines,
  scaleFormulaLineRequirement,
  suggestFefoAllocations,
  validatePartialReceipt,
} from "@/lib/erp/planning-math";
import {
  computeBatchYieldPct,
  evaluateReconciliation,
  validateLotForIssue,
} from "@/lib/erp/batch-math";
import {
  isBatchReleasedForFgOrDispatch,
  validateQaDispositionRequest,
} from "@/lib/erp/quality-gates";
import { isDispatchBlocked } from "@/lib/orders/workflow";
import {
  computeFgBalance,
  neutralizeCsvCell,
  validateFgDispatch,
} from "@/lib/erp/fg-traceability";
import { groupCurrencyTotals } from "@/lib/reports/executive-metrics";
import { getTodayRangeInTimeZone } from "@/lib/business-time";
import { canUserPerform } from "@/lib/authz/permissions";

const KG = { code: "KG", dimension: "MASS", factorToBase: "1" };
const G = { code: "G", dimension: "MASS", factorToBase: "0.001" };

describe("Phase 14: End-to-End Lifecycle Chain Verification (pure/domain logic, TEST- data)", () => {
  test("executes complete Inquiry → Quotation → Plan → Procurement → GRN → QC → Issue → Batch → QA → FG → Dispatch → Report chain with zero negative stock", () => {
    const todayRange = getTodayRangeInTimeZone("Asia/Kolkata", new Date("2026-12-22T19:00:00.000Z"));
    expect(todayRange.dateKey).toBe("2026-12-23");
    const todayUtc = new Date(`${todayRange.dateKey}T00:00:00.000Z`);

    // 1. Pipeline Lost/Cancel requires reason
    expect(isReasonRequiredForStage("LOST")).toBe(true);
    expect(isReasonRequiredForStage("CANCELLED")).toBe(true);

    // 2. Quotation exact Decimal totals
    const quoteTotals = computeQuotationTotals([
      { description: "TEST Tablet 10x10", quantity: "1000", unit_price: "25.50", discount_pct: "5", tax_pct: "12" },
    ]);
    expect(quoteTotals.subtotal.toFixed(2)).toBe("25500.00");
    expect(quoteTotals.discount_total.toFixed(2)).toBe("1275.00");
    expect(quoteTotals.tax_total.toFixed(2)).toBe("2907.00");
    expect(quoteTotals.grand_total.toFixed(2)).toBe("27132.00");

    // 3. Multi-currency pipeline never sums across currencies
    expect(
      groupCurrencyTotals([
        { currency: "INR", amount: quoteTotals.grand_total },
        { currency: "USD", amount: "1000.00" },
      ])
    ).toEqual([
      { currency: "INR", total: "27132.00" },
      { currency: "USD", total: "1000.00" },
    ]);

    // 4. Plan BOM scaling (500 G per std batch 100 -> target 200 x 2 batches = 4x -> 2 KG + 5% wastage = 2.1 KG)
    expect(convertQuantity("500", G, KG).toFixed(4)).toBe("0.5000");
    const req = scaleFormulaLineRequirement({
      bomQuantity: "500",
      bomUom: G,
      stockUom: KG,
      standardBatchSize: "100",
      targetBatchSize: "200",
      batchCount: 2,
      wastagePct: "5",
    });
    expect(req.requiredQty.toFixed(4)).toBe("2.1000");

    // 5. Before QC approval: QC_PENDING stock is NOT available -> full shortage shown separately from open PO
    const beforeQc = computeAvailableApprovedStock(
      [{ id: "lot-1", internalLotNumber: "TEST-RM-01", qcStatus: "QC_PENDING", expiryDate: "2028-01-01", onHand: 5, reserved: 0 }],
      todayUtc
    );
    expect(beforeQc.availableStock.toNumber()).toBe(0);
    expect(beforeQc.qcPendingOnHand.toNumber()).toBe(5);
    const shortage = computeShortageSummary({ requiredQty: req.requiredQty, availableStock: beforeQc.availableStock, openPoQty: 10 });
    expect(shortage.shortageQty.toFixed(4)).toBe("2.1000");
    expect(shortage.openPoQty.toFixed(4)).toBe("10.0000");

    // 6. Procurement PO totals & partial GRN receipts (over-receipt blocked)
    const poTotals = computePurchaseOrderTotals([{ orderedQty: "10", unitRate: "400", taxPct: "18" }]);
    expect(poTotals.grandTotal.toFixed(2)).toBe("4720.00");
    const grn1 = validatePartialReceipt({ orderedQty: 10, alreadyReceivedQty: 0, receiptQty: 4 });
    expect(grn1.ok).toBe(true);
    expect(derivePoStatusFromLines([{ orderedQty: 10, receivedQty: 4 }], "ISSUED")).toBe("PARTIALLY_RECEIVED");
    expect(validatePartialReceipt({ orderedQty: 10, alreadyReceivedQty: 4, receiptQty: 7 }).ok).toBe(false);
    expect(derivePoStatusFromLines([{ orderedQty: 10, receivedQty: 10 }], "PARTIALLY_RECEIVED")).toBe("RECEIVED");

    // 7. Strict QC/QA permission checks (no admin bypass)
    expect(canUserPerform({ role: "admin", department: "SALES", active: true }, "qc", "approve")).toBe(false);
    expect(canUserPerform({ role: "user", department: "QC", active: true }, "qc", "approve")).toBe(true);
    expect(canUserPerform({ role: "admin", department: "PRODUCTION", active: true }, "qa", "approve")).toBe(false);
    expect(canUserPerform({ role: "user", department: "QA", active: true }, "qa", "approve")).toBe(true);

    // 8. After QC approves TEST-RM-01 -> FEFO reservation & stock ledger movement with no negative stock
    const approvedLots = [
      { id: "lot-1", internalLotNumber: "TEST-RM-01", qcStatus: "APPROVED", expiryDate: "2028-01-01", onHand: 4, reserved: 0 },
    ];
    const fefo = suggestFefoAllocations(req.requiredQty, approvedLots, todayUtc);
    expect(fefo.allocations[0]?.allocateQty.toFixed(4)).toBe("2.1000");

    const ledger: Array<{ qtyDelta: any; reservedDelta: any }> = [computeLedgerDeltas("RECEIPT", "4")];
    ledger.push(computeLedgerDeltas("RESERVE", "2.1"));
    const afterReserve = computeLotBalance(ledger);
    expect(afterReserve.onHand.toFixed(4)).toBe("4.0000");
    expect(afterReserve.reserved.toFixed(4)).toBe("2.1000");
    expect(afterReserve.available.toFixed(4)).toBe("1.9000");

    // Block unapproved issue & negative over-draw
    expect(
      validateLotForIssue({ internalLotNumber: "TEST-PND", qcStatus: "QC_PENDING", expiryDate: "2028-01-01", onHand: 10, issueQty: 1 }, todayUtc).ok
    ).toBe(false);
    expect(
      validateLotForIssue({ internalLotNumber: "TEST-RM-01", qcStatus: "APPROVED", expiryDate: "2028-01-01", onHand: 4, issueQty: 2.1 }, todayUtc).ok
    ).toBe(true);

    const overDraw = validateStockMovement(afterReserve, computeLedgerDeltas("ISSUE", "5"));
    expect(overDraw.ok).toBe(false);

    // Issue 2.1 KG -> unreserve 2.1 KG -> return 0.1 KG
    ledger.push(computeLedgerDeltas("UNRESERVE", "2.1"));
    ledger.push(computeLedgerDeltas("ISSUE", "2.1"));
    ledger.push(computeLedgerDeltas("RETURN", "0.1"));
    const finalRmBal = computeLotBalance(ledger);
    expect(finalRmBal.onHand.toFixed(4)).toBe("2.0000");
    expect(finalRmBal.reserved.toFixed(4)).toBe("0.0000");

    // 9. Batch yield & material reconciliation (issued 2.1 = consumed 1.95 + returned 0.1 + wastage 0.05)
    expect(computeBatchYieldPct("400", "396")?.toFixed(2)).toBe("99.00");
    const rec = evaluateReconciliation({
      issuedQty: "2.1",
      consumedQty: "1.95",
      returnedQty: "0.1",
      wastageQty: "0.05",
    });
    expect(rec.balanced).toBe(true);
    expect(rec.canReconcile).toBe(true);

    // 10. QA gate blocks dispatch even when order-level qa_released=true until batch is RELEASED
    expect(isDispatchBlocked({ status: "READY_FOR_DISPATCH", qa_released: true }, [{ qaDisposition: "PENDING" }])).toBe(true);
    expect(isBatchReleasedForFgOrDispatch({ qaDisposition: "REJECTED" })).toBe(false);
    expect(
      validateQaDispositionRequest({ decision: "RELEASED", remarks: "TEST-CoA verified", actorId: "qa-1", actorDepartment: "QA", actorActive: true }).ok
    ).toBe(true);
    expect(isDispatchBlocked({ status: "READY_FOR_DISPATCH", qa_released: true }, [{ qaDisposition: "RELEASED" }])).toBe(false);

    // 11. Finished goods ledger & partial dispatch (over-dispatch blocked)
    const fgEntries = [
      { qtyDelta: "396", allocatedDelta: "0" },
      { qtyDelta: "-150", allocatedDelta: "0" },
    ];
    const fgBal = computeFgBalance(fgEntries);
    expect(fgBal.onHand.toNumber()).toBe(246);
    expect(
      validateFgDispatch({ fgOnHand: fgBal.onHand, dispatchQty: 150, orderedQtyForSo: 396, alreadyDispatchedForSo: 150 })
    ).toEqual({ ok: true, nextOrderStatus: "PARTIALLY_DISPATCHED" });
    expect(
      validateFgDispatch({ fgOnHand: fgBal.onHand, dispatchQty: 250, orderedQtyForSo: 396, alreadyDispatchedForSo: 150 }).ok
    ).toBe(false);
    expect(
      validateFgDispatch({ fgOnHand: fgBal.onHand, dispatchQty: 96, orderedQtyForSo: 396, alreadyDispatchedForSo: 300 })
    ).toEqual({ ok: true, nextOrderStatus: "DISPATCHED" });

    // 12. Export CSV formula-injection neutralization
    expect(neutralizeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
  });
});
