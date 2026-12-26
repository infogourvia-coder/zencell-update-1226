jest.mock("server-only", () => ({}), { virtual: true });

import {
  computeBatchYieldPct,
  deriveMrStatusFromLines,
  evaluateReconciliation,
  validateLotForIssue,
} from "@/lib/erp/batch-math";

describe("Phase 7: Material Issue, Reconciliation & Batch Manufacturing", () => {
  const today = new Date("2026-12-23T00:00:00Z");

  test("allows issuing APPROVED unexpired lot with sufficient balance", () => {
    expect(
      validateLotForIssue(
        { internalLotNumber: "TEST-OK", qcStatus: "APPROVED", expiryDate: "2027-06-01", onHand: 50, issueQty: 25 },
        today
      )
    ).toEqual({ ok: true });
  });

  test("strictly blocks QC_PENDING, HOLD, REJECTED, expired, and insufficient lots", () => {
    expect(
      validateLotForIssue(
        { internalLotNumber: "TEST-PND", qcStatus: "QC_PENDING", expiryDate: "2027-06-01", onHand: 50, issueQty: 10 },
        today
      ).ok
    ).toBe(false);
    expect(
      validateLotForIssue(
        { internalLotNumber: "TEST-HLD", qcStatus: "HOLD", expiryDate: "2027-06-01", onHand: 50, issueQty: 10 },
        today
      ).ok
    ).toBe(false);
    expect(
      validateLotForIssue(
        { internalLotNumber: "TEST-REJ", qcStatus: "REJECTED", expiryDate: "2027-06-01", onHand: 50, issueQty: 10 },
        today
      ).ok
    ).toBe(false);
    expect(
      validateLotForIssue(
        { internalLotNumber: "TEST-EXP", qcStatus: "APPROVED", expiryDate: "2026-12-22", onHand: 50, issueQty: 10 },
        today
      ).ok
    ).toBe(false);
    expect(
      validateLotForIssue(
        { internalLotNumber: "TEST-LOW", qcStatus: "APPROVED", expiryDate: "2027-06-01", onHand: 5, issueQty: 10 },
        today
      ).ok
    ).toBe(false);
  });

  test("reconciles balanced issue (issued = consumed + returned + wastage)", () => {
    const res = evaluateReconciliation({
      issuedQty: "100",
      consumedQty: "88.5",
      returnedQty: "10",
      wastageQty: "1.5",
    });
    expect(res.balanced).toBe(true);
    expect(res.canReconcile).toBe(true);
    expect(res.varianceQty.toNumber()).toBe(0);
  });

  test("blocks unexplained or unapproved variance, allows explained AND approved variance", () => {
    const noReason = evaluateReconciliation({
      issuedQty: "100",
      consumedQty: "95",
      returnedQty: "2",
      wastageQty: "1",
    });
    expect(noReason.balanced).toBe(false);
    expect(noReason.canReconcile).toBe(false);
    expect(noReason.varianceQty.toNumber()).toBe(2);

    const noApprover = evaluateReconciliation({
      issuedQty: "100",
      consumedQty: "95",
      returnedQty: "2",
      wastageQty: "1",
      varianceReason: "TEST-spillage during granulation",
    });
    expect(noApprover.canReconcile).toBe(false);

    const approved = evaluateReconciliation({
      issuedQty: "100",
      consumedQty: "95",
      returnedQty: "2",
      wastageQty: "1",
      varianceReason: "TEST-spillage during granulation",
      varianceApprovedBy: "user-qa-1",
    });
    expect(approved.balanced).toBe(false);
    expect(approved.canReconcile).toBe(true);
    expect(approved.varianceQty.toNumber()).toBe(2);
  });

  test("rejects negative consumed/returned/wastage quantities", () => {
    const neg = evaluateReconciliation({
      issuedQty: "100",
      consumedQty: "-5",
      returnedQty: "0",
      wastageQty: "0",
    });
    expect(neg.canReconcile).toBe(false);
  });

  test("computes exact Decimal batch yield % and derives MR status", () => {
    expect(computeBatchYieldPct("1000", "985")?.toFixed(2)).toBe("98.50");
    expect(computeBatchYieldPct("0", "10")).toBeNull();
    expect(deriveMrStatusFromLines([{ requestedQty: 50, issuedQty: 20 }], "APPROVED")).toBe("PARTIALLY_ISSUED");
    expect(deriveMrStatusFromLines([{ requestedQty: 50, issuedQty: 50 }], "PARTIALLY_ISSUED")).toBe("ISSUED");
  });
});
