jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("@/lib/auth-server", () => ({ getSession: jest.fn() }));
jest.mock("@/lib/prisma", () => ({ prismadb: {} }));

import {
  computeAvailableApprovedStock,
  computePurchaseOrderTotals,
  computeShortageSummary,
  derivePoStatusFromLines,
  scaleFormulaLineRequirement,
  suggestFefoAllocations,
  validatePartialReceipt,
} from "@/lib/erp/planning-math";
import { IncompatibleUomError } from "@/lib/erp/stock-math";
import { canUserPerform } from "@/lib/authz/permissions";

const KG = { code: "KG", dimension: "MASS", factorToBase: "1" };
const G = { code: "G", dimension: "MASS", factorToBase: "0.001" };
const L = { code: "L", dimension: "VOLUME", factorToBase: "1" };

describe("Phase 6: Planning, Procurement & Incoming QC", () => {
  test("scales BOM requirement with batch size ratio, batch count, and wastage %", () => {
    // 10 KG per std batch of 100, planned 150 x 2 batches = 30 KG + 5% wastage = 31.5 KG
    const res = scaleFormulaLineRequirement({
      bomQuantity: "10",
      bomUom: KG,
      stockUom: KG,
      standardBatchSize: "100",
      targetBatchSize: "150",
      batchCount: 2,
      wastagePct: "5",
    });
    expect(res.baseQty.toFixed(4)).toBe("10.0000");
    expect(res.scaledQty.toFixed(4)).toBe("30.0000");
    expect(res.wastageQty.toFixed(4)).toBe("1.5000");
    expect(res.requiredQty.toFixed(4)).toBe("31.5000");
  });

  test("converts compatible BOM UoM (G -> KG) when scaling", () => {
    // 250 G = 0.25 KG per std batch of 100; 200 x 3 batches = 6x -> 1.5 KG + 10% = 1.65 KG
    const res = scaleFormulaLineRequirement({
      bomQuantity: "250",
      bomUom: G,
      stockUom: KG,
      standardBatchSize: "100",
      targetBatchSize: "200",
      batchCount: 3,
      wastagePct: "10",
    });
    expect(res.baseQty.toFixed(4)).toBe("0.2500");
    expect(res.scaledQty.toFixed(4)).toBe("1.5000");
    expect(res.requiredQty.toFixed(4)).toBe("1.6500");
  });

  test("blocks incompatible UoM conversion (L -> KG) during scaling", () => {
    expect(() =>
      scaleFormulaLineRequirement({
        bomQuantity: "5",
        bomUom: L,
        stockUom: KG,
        standardBatchSize: "100",
        targetBatchSize: "100",
        batchCount: 1,
        wastagePct: "0",
      })
    ).toThrow(IncompatibleUomError);
  });

  test("excludes QC_PENDING, HOLD, REJECTED, and expired stock from available stock", () => {
    const today = new Date("2026-12-23T00:00:00Z");
    const summary = computeAvailableApprovedStock(
      [
        { id: "1", internalLotNumber: "TEST-APP", qcStatus: "APPROVED", expiryDate: "2027-06-01", onHand: 100, reserved: 25 },
        { id: "2", internalLotNumber: "TEST-PND", qcStatus: "QC_PENDING", expiryDate: "2027-06-01", onHand: 500, reserved: 0 },
        { id: "3", internalLotNumber: "TEST-HLD", qcStatus: "HOLD", expiryDate: "2027-06-01", onHand: 80, reserved: 0 },
        { id: "4", internalLotNumber: "TEST-REJ", qcStatus: "REJECTED", expiryDate: "2027-06-01", onHand: 40, reserved: 0 },
        { id: "5", internalLotNumber: "TEST-EXP", qcStatus: "APPROVED", expiryDate: "2026-01-01", onHand: 60, reserved: 0 },
      ],
      today
    );
    expect(summary.approvedOnHand.toNumber()).toBe(100);
    expect(summary.approvedReserved.toNumber()).toBe(25);
    expect(summary.availableStock.toNumber()).toBe(75);
    expect(summary.qcPendingOnHand.toNumber()).toBe(500);
    expect(summary.holdOrRejectedOnHand.toNumber()).toBe(120);
    expect(summary.expiredOnHand.toNumber()).toBe(60);
  });

  test("computes shortages separately from open PO quantities", () => {
    const s = computeShortageSummary({ requiredQty: 120, availableStock: 50, openPoQty: 100 });
    expect(s.shortageQty.toNumber()).toBe(70);
    expect(s.openPoQty.toNumber()).toBe(100);
    expect(s.netShortageAfterOpenPo.toNumber()).toBe(0);
  });

  test("suggests FEFO allocations using earliest expiry first and skips ineligible lots", () => {
    const today = new Date("2026-12-23T00:00:00Z");
    const fefo = suggestFefoAllocations(
      80,
      [
        { id: "late", internalLotNumber: "TEST-LATE", qcStatus: "APPROVED", expiryDate: "2028-01-01", onHand: 100, reserved: 0 },
        { id: "pending", internalLotNumber: "TEST-PND", qcStatus: "QC_PENDING", expiryDate: "2027-01-01", onHand: 100, reserved: 0 },
        { id: "expired", internalLotNumber: "TEST-EXP", qcStatus: "APPROVED", expiryDate: "2026-12-01", onHand: 100, reserved: 0 },
        { id: "soon", internalLotNumber: "TEST-SOON", qcStatus: "APPROVED", expiryDate: "2027-02-01", onHand: 50, reserved: 10 },
      ],
      today
    );
    expect(fefo.allocations.map((a) => ({ lot: a.internalLotNumber, qty: a.allocateQty.toNumber() }))).toEqual([
      { lot: "TEST-SOON", qty: 40 },
      { lot: "TEST-LATE", qty: 40 },
    ]);
    expect(fefo.allocatedTotal.toNumber()).toBe(80);
    expect(fefo.remainingQty.toNumber()).toBe(0);
  });

  test("calculates exact Decimal PO totals with taxes", () => {
    const totals = computePurchaseOrderTotals([
      { orderedQty: "100", unitRate: "12.50", taxPct: "18" },
      { orderedQty: "50", unitRate: "20.00", taxPct: "12" },
    ]);
    expect(totals.subtotal.toFixed(2)).toBe("2250.00");
    expect(totals.taxTotal.toFixed(2)).toBe("345.00");
    expect(totals.grandTotal.toFixed(2)).toBe("2595.00");
  });

  test("allows partial receipts, blocks over-receipts, and derives PO status", () => {
    const first = validatePartialReceipt({ orderedQty: 100, alreadyReceivedQty: 0, receiptQty: 40 });
    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.newTotalReceived.toNumber()).toBe(40);
      expect(first.pendingAfter.toNumber()).toBe(60);
    }

    const over = validatePartialReceipt({ orderedQty: 100, alreadyReceivedQty: 40, receiptQty: 65 });
    expect(over.ok).toBe(false);

    expect(derivePoStatusFromLines([{ orderedQty: 100, receivedQty: 40 }], "ISSUED")).toBe("PARTIALLY_RECEIVED");
    expect(derivePoStatusFromLines([{ orderedQty: 100, receivedQty: 100 }], "PARTIALLY_RECEIVED")).toBe("RECEIVED");
  });

  test("incoming QC approval is restricted strictly to QC department (no admin/manager bypass)", () => {
    expect(canUserPerform({ role: "admin", department: "PRODUCTION", active: true }, "qc", "approve")).toBe(false);
    expect(canUserPerform({ role: "manager", department: "RM", active: true }, "qc", "approve")).toBe(false);
    expect(canUserPerform({ role: "user", department: "QC", active: true }, "qc", "approve")).toBe(true);
    expect(canUserPerform({ role: "user", department: "QC", active: false }, "qc", "approve")).toBe(false);
  });
});
