jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("@/lib/audit-log", () => ({ writeAuditLog: jest.fn() }));

const mockRequirePermission = jest.fn();
jest.mock("@/lib/authz", () => ({
  requirePermission: (...args: unknown[]) => mockRequirePermission(...args),
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
}));

const mockBatchFindUnique = jest.fn();
const mockLotFindUnique = jest.fn();

jest.mock("@/lib/prisma", () => ({
  prismadb: {
    crm_ManufacturingBatches: {
      findUnique: (...args: unknown[]) => mockBatchFindUnique(...args),
    },
    erp_MaterialLots: {
      findUnique: (...args: unknown[]) => mockLotFindUnique(...args),
    },
  },
}));

import Decimal from "decimal.js";
import {
  buildCsvDocument,
  computeFgBalance,
  neutralizeCsvCell,
  validateFgDispatch,
} from "@/lib/erp/fg-traceability";
import { getBackwardTrace, getForwardTrace } from "@/actions/erp/dispatch-trace";

describe("Phase 9: Packing, FG Ledger, Dispatch & Bidirectional Traceability", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRequirePermission.mockResolvedValue({ id: "u1", role: "user", department: "DISPATCH", active: true });
  });

  test("computes FG ledger balance accurately", () => {
    const bal = computeFgBalance([
      { qtyDelta: "100", allocatedDelta: "0" },
      { qtyDelta: "0", allocatedDelta: "40" },
      { qtyDelta: "-30", allocatedDelta: "0" },
    ]);
    expect(bal.onHand.toNumber()).toBe(70);
    expect(bal.allocated.toNumber()).toBe(40);
    expect(bal.available.toNumber()).toBe(30);
  });

  test("allows partial dispatch and blocks over-dispatch against FG and Sales Order", () => {
    const partial = validateFgDispatch({
      fgOnHand: 100,
      dispatchQty: 40,
      orderedQtyForSo: 100,
      alreadyDispatchedForSo: 0,
    });
    expect(partial).toEqual({ ok: true, nextOrderStatus: "PARTIALLY_DISPATCHED" });

    const final = validateFgDispatch({
      fgOnHand: 60,
      dispatchQty: 60,
      orderedQtyForSo: 100,
      alreadyDispatchedForSo: 40,
    });
    expect(final).toEqual({ ok: true, nextOrderStatus: "DISPATCHED" });

    const overFg = validateFgDispatch({ fgOnHand: 50, dispatchQty: 55 });
    expect(overFg.ok).toBe(false);

    const overSo = validateFgDispatch({
      fgOnHand: 100,
      dispatchQty: 40,
      orderedQtyForSo: 100,
      alreadyDispatchedForSo: 70,
    });
    expect(overSo.ok).toBe(false);
  });

  test("neutralizes CSV formula injection characters", () => {
    expect(neutralizeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(neutralizeCsvCell("+1+2")).toBe("'+1+2");
    expect(neutralizeCsvCell("@SUM(A1:A2)")).toBe("'@SUM(A1:A2)");
    expect(neutralizeCsvCell("Normal, Text")).toBe('"Normal, Text"');
    const csv = buildCsvDocument(["Col"], [["=1+1"]]);
    expect(csv).toBe("Col\r\n'=1+1");
  });

  test("traces one test batch in both directions with matching quantities", async () => {
    const sharedIssueLine = {
      issuedQty: new Decimal("50"),
      consumedQty: new Decimal("48"),
      material: { code: "RM-TEST", name: "TEST Excipient", kind: "RM" },
      uom: { code: "KG" },
      lot: {
        internalLotNumber: "TEST-LOT-01",
        supplierLotNumber: "SUP-LOT-99",
        supplier: { name: "TEST Supplier" },
        grnLines: [{ grn: { grnNumber: "GRN-2026-0001" } }],
      },
    };
    const sharedDispatchItem = {
      quantity: new Decimal("200"),
      unit: "PACKS",
      dispatch: {
        id: "dsp-1",
        dispatch_number: "DSP-2026-0001",
        invoice_ref: "INV-001",
        dispatch_date: new Date("2026-12-23T00:00:00Z"),
        delivered_date: null,
        status: "DISPATCHED",
        order: { order_number: "SO-2026-0001", account: { name: "TEST Pharma Customer" } },
      },
    };
    const sharedPacking = {
      packingBatchNumber: "PKB-2026-0001",
      actualPacks: new Decimal("200"),
      packSize: "10x10",
      artworkVersion: "AW-v1",
      qaStatus: "RELEASED",
      pmLots: [],
    };

    mockBatchFindUnique.mockResolvedValue({
      id: "batch-1",
      batch_number: "TEST-B-001",
      qaDisposition: "RELEASED",
      planned_qty: new Decimal("200"),
      produced_qty: new Decimal("200"),
      product: { name: "TEST Tablet" },
      materialIssues: [{ lines: [sharedIssueLine] }],
      packingBatches: [sharedPacking],
      dispatch_items: [sharedDispatchItem],
    });

    mockLotFindUnique.mockResolvedValue({
      id: "lot-1",
      internalLotNumber: "TEST-LOT-01",
      supplierLotNumber: "SUP-LOT-99",
      material: { code: "RM-TEST", name: "TEST Excipient" },
      supplier: { name: "TEST Supplier" },
      grnLines: [{ grn: { grnNumber: "GRN-2026-0001" } }],
      ledgerEntries: [{ qtyDelta: new Decimal("50") }],
      issueLines: [
        {
          issuedQty: new Decimal("50"),
          consumedQty: new Decimal("48"),
          issue: {
            batch: {
              id: "batch-1",
              batch_number: "TEST-B-001",
              qaDisposition: "RELEASED",
              packingBatches: [sharedPacking],
              dispatch_items: [sharedDispatchItem],
            },
          },
        },
      ],
      packingPmLots: [],
    });

    const back = await getBackwardTrace("batch-1");
    const fwd = await getForwardTrace("lot-1");
    expect(back.ok).toBe(true);
    expect(fwd.ok).toBe(true);
    if (back.ok && fwd.ok) {
      expect(back.data.materials[0].supplierLotNumber).toBe("SUP-LOT-99");
      expect(back.data.materials[0].qtyUsed).toBe("48");
      expect(fwd.data.batches[0].batchNumber).toBe("TEST-B-001");
      expect(fwd.data.batches[0].qtyConsumed).toBe("48");
      expect(fwd.data.batches[0].customers[0].quantity).toBe(back.data.dispatches[0].quantity);
    }
  });
});
