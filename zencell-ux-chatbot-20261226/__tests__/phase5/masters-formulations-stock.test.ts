jest.mock("server-only", () => ({}), { virtual: true });

jest.mock("@/lib/prisma", () => ({
  prismadb: {
    erp_Formulations: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    erp_FormulationLines: {
      deleteMany: jest.fn(),
    },
    erp_MaterialLots: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    erp_StockLedger: {
      create: jest.fn(),
    },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(async (fn: any) => fn((prismadb as any))),
  },
}));

jest.mock("@/lib/authz", () => ({
  requirePermission: jest.fn(),
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
}));

jest.mock("@/lib/audit-log", () => ({
  writeAuditLog: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

import { prismadb } from "@/lib/prisma";
import { requirePermission, AuthorizationError } from "@/lib/authz";
import {
  computeLedgerDeltas,
  computeLotBalance,
  convertQuantity,
  IncompatibleUomError,
  validateOpeningStockRows,
  validateStockMovement,
} from "@/lib/erp/stock-math";
import { approveFormulation, updateFormulation } from "@/actions/erp/formulations";
import { postStockMovement } from "@/actions/erp/inventory";

const mockPerm = requirePermission as jest.MockedFunction<typeof requirePermission>;
const db = prismadb as any;

describe("Phase 5: UoM conversions & ledger math", () => {
  const KG = { code: "KG", dimension: "MASS", factorToBase: "1" };
  const G = { code: "G", dimension: "MASS", factorToBase: "0.001" };
  const ML = { code: "ML", dimension: "VOLUME", factorToBase: "0.001" };
  const NOS = { code: "NOS", dimension: "COUNT", factorToBase: "1" };

  test("converts compatible units with exact Decimal precision", () => {
    expect(convertQuantity("2.5", KG, G).toFixed(4)).toBe("2500.0000");
    expect(convertQuantity("500", G, KG).toFixed(4)).toBe("0.5000");
  });

  test("blocks incompatible cross-dimension conversions", () => {
    expect(() => convertQuantity("10", KG, ML)).toThrow(IncompatibleUomError);
    expect(() => convertQuantity("10", G, NOS)).toThrow(IncompatibleUomError);
  });

  test("derives lot balances from append-only ledger and blocks negative stock", () => {
    const balance = computeLotBalance([
      computeLedgerDeltas("RECEIPT", 100),
      computeLedgerDeltas("RESERVE", 30),
      computeLedgerDeltas("ISSUE", 20),
      computeLedgerDeltas("RETURN", 5),
      computeLedgerDeltas("WASTAGE", 5),
    ]);
    // onHand = 100 - 20 + 5 - 5 = 80; reserved = 30; available = 50
    expect(balance.onHand.toNumber()).toBe(80);
    expect(balance.reserved.toNumber()).toBe(30);
    expect(balance.available.toNumber()).toBe(50);

    const badIssue = validateStockMovement(balance, computeLedgerDeltas("ISSUE", 85));
    expect(badIssue.ok).toBe(false);

    const badReserve = validateStockMovement(balance, computeLedgerDeltas("RESERVE", 60));
    expect(badReserve.ok).toBe(false);

    const okIssue = validateStockMovement(balance, computeLedgerDeltas("ISSUE", 50));
    expect(okIssue.ok).toBe(true);
    if (okIssue.ok) {
      expect(okIssue.next.onHand.toNumber()).toBe(30);
      expect(okIssue.next.available.toNumber()).toBe(0);
    }

    const dipIntoReserved = validateStockMovement(balance, computeLedgerDeltas("ISSUE", 55));
    expect(dipIntoReserved.ok).toBe(false);
  });

  test("opening stock import always sets QC_PENDING and catches invalid rows", () => {
    const res = validateOpeningStockRows([
      {
        material_code: "rm-001",
        internal_lot_number: "TEST-LOT-01",
        quantity: "50",
        uom_code: "kg",
      },
      {
        material_code: "rm-001",
        internal_lot_number: "TEST-LOT-01", // duplicate in file
        quantity: "10",
        uom_code: "kg",
      },
      {
        material_code: "rm-002",
        internal_lot_number: "TEST-LOT-02",
        quantity: "-5",
        uom_code: "kg",
      },
    ]);
    expect(res.valid).toHaveLength(1);
    expect(res.valid[0].qcStatus).toBe("QC_PENDING");
    expect(res.errors).toHaveLength(2);
  });
});

describe("Phase 5: Approved formula immutability & concurrent issue guard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPerm.mockResolvedValue({ id: "u-prod", role: "user", department: "PRODUCTION", active: true });
  });

  test("approved formulation cannot be edited", async () => {
    db.erp_Formulations.findUnique.mockResolvedValueOnce({
      id: "11111111-1111-4111-8111-111111111111",
      status: "APPROVED",
    });

    const res = await updateFormulation({
      id: "11111111-1111-4111-8111-111111111111",
      standardBatchSize: 1000,
      uomId: "22222222-2222-4222-8222-222222222222",
      lines: [
        {
          materialId: "33333333-3333-4333-8333-333333333333",
          kind: "RM",
          quantity: 10,
          uomId: "22222222-2222-4222-8222-222222222222",
          wastagePct: 0,
        },
      ],
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/read-only/i);
    expect(db.erp_Formulations.update).not.toHaveBeenCalled();
  });

  test("non-QA user cannot approve formulation", async () => {
    mockPerm.mockRejectedValueOnce(new AuthorizationError());
    const res = await approveFormulation("11111111-1111-4111-8111-111111111111");
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/QA department/i);
  });

  test("serialized concurrent issue test cannot over-draw a lot", async () => {
    // Shared ledger state representing a lot with 100 units on-hand
    const ledger: Array<{ qtyDelta: string; reservedDelta: string }> = [
      { qtyDelta: "100.0000", reservedDelta: "0.0000" },
    ];
    let lockChain = Promise.resolve();

    db.$transaction.mockImplementation(async (fn: any) => {
      let release!: () => void;
      const prev = lockChain;
      lockChain = new Promise<void>((r) => {
        release = r;
      });
      await prev;
      try {
        return await fn({
          $queryRaw: async () => [{ id: "11111111-1111-4111-8111-111111111111" }],
          erp_MaterialLots: {
            findUnique: async () => ({
              id: "11111111-1111-4111-8111-111111111111",
              materialId: "mat-1",
              material: { id: "mat-1", uomId: "uom-1" },
              ledgerEntries: [...ledger],
            }),
          },
          erp_StockLedger: {
            create: async ({ data }: any) => {
              ledger.push({
                qtyDelta: data.qtyDelta.toString(),
                reservedDelta: data.reservedDelta.toString(),
              });
              return { id: `entry-${ledger.length}` };
            },
          },
        });
      } finally {
        release();
      }
    });

    const [r1, r2] = await Promise.all([
      postStockMovement({
        lotId: "11111111-1111-4111-8111-111111111111",
        txnType: "ISSUE",
        quantity: 70,
        reason: "Batch A issue",
      }),
      postStockMovement({
        lotId: "11111111-1111-4111-8111-111111111111",
        txnType: "ISSUE",
        quantity: 70,
        reason: "Batch B issue",
      }),
    ]);

    const succeeded = [r1, r2].filter((r) => r.ok);
    const failed = [r1, r2].filter((r) => !r.ok);
    expect(succeeded).toHaveLength(1);
    expect(failed).toHaveLength(1);
    if (!failed[0].ok) expect(failed[0].error).toMatch(/Insufficient stock/i);
    expect(computeLotBalance(ledger).onHand.toNumber()).toBe(30);
  });
});
