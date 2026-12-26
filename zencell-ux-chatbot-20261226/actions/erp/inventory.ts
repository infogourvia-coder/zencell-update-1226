"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { requirePermission, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import {
  computeLedgerDeltas,
  computeLotBalance,
  validateOpeningStockRows,
  validateStockMovement,
  type OpeningStockImportRow,
} from "@/lib/erp/stock-math";
import { parseSpreadsheetFile } from "@/lib/spreadsheet/parse";
import { serializeDecimalsList } from "@/lib/serialize-decimals";
import { describeDatabaseError, isMissingSchemaError } from "@/lib/prisma-errors";

const receiveLotSchema = z.object({
  materialId: z.string().uuid(),
  supplierId: z.string().uuid().optional().nullable().or(z.literal("")),
  internalLotNumber: z.string().trim().min(1).max(100),
  supplierLotNumber: z.string().trim().max(100).optional().nullable(),
  quantity: z.coerce.number().positive("Receipt quantity must be greater than 0"),
  uomId: z.string().uuid(),
  mfgDate: z.string().optional().nullable(),
  expiryDate: z.string().optional().nullable(),
  storageLocation: z.string().trim().max(120).optional().nullable(),
  coaRef: z.string().trim().max(200).optional().nullable(),
  reason: z.string().trim().max(400).optional().nullable(),
});

const movementSchema = z.object({
  lotId: z.string().uuid(),
  txnType: z.enum(["RECEIPT", "RESERVE", "UNRESERVE", "ISSUE", "RETURN", "REJECT", "WASTAGE", "ADJUSTMENT"]),
  quantity: z.coerce.number().refine((n) => n !== 0, "Quantity must be non-zero"),
  referenceType: z.string().trim().max(60).optional().nullable(),
  referenceId: z.string().trim().max(120).optional().nullable(),
  reason: z.string().trim().min(1, "Reason is required for stock movements").max(500),
});

export async function listMaterialLotsWithBalances(kind?: "RM" | "PM") {
  try {
    await requirePermission("inventory", "view");
  } catch (e) {
    if (e instanceof AuthenticationError) return { state: "error" as const, data: [], error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { state: "error" as const, data: [], error: "Forbidden" };
    throw e;
  }

  try {
    const lots = await prismadb.erp_MaterialLots.findMany({
      where: kind ? { material: { kind } } : undefined,
      include: {
        material: {
          select: {
            id: true,
            code: true,
            name: true,
            kind: true,
            uomId: true,
            uom: { select: { code: true } },
          },
        },
        supplier: { select: { id: true, name: true, code: true } },
        ledgerEntries: { select: { qtyDelta: true, reservedDelta: true } },
      },
      orderBy: [{ expiryDate: "asc" }, { createdAt: "desc" }],
      take: 300,
    });

    const data = lots.map((lot) => {
      const bal = computeLotBalance(lot.ledgerEntries);
      return {
        id: lot.id,
        internalLotNumber: lot.internalLotNumber,
        supplierLotNumber: lot.supplierLotNumber,
        materialId: lot.materialId,
        materialCode: lot.material.code,
        materialName: lot.material.name,
        materialKind: lot.material.kind,
        uomCode: lot.material.uom.code,
        uomId: lot.material.uomId,
        supplierName: lot.supplier?.name ?? null,
        mfgDate: lot.mfgDate ? lot.mfgDate.toISOString() : null,
        expiryDate: lot.expiryDate ? lot.expiryDate.toISOString() : null,
        storageLocation: lot.storageLocation,
        qcStatus: lot.qcStatus,
        coaRef: lot.coaRef,
        onHand: bal.onHand.toNumber(),
        reserved: bal.reserved.toNumber(),
        available: bal.available.toNumber(),
      };
    });
    return { state: "ok" as const, data };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    console.error("[LIST_MATERIAL_LOTS]", err);
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load material lots") };
  }
}

export async function receiveMaterialLot(raw: z.input<typeof receiveLotSchema>) {
  let actor;
  try {
    actor = await requirePermission("inventory", "create");
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }

  const parsed = receiveLotSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid receipt data" };
  }
  const d = parsed.data;
  const deltas = computeLedgerDeltas("RECEIPT", d.quantity);

  try {
    const lot = await prismadb.$transaction(async (tx) => {
      const createdLot = await tx.erp_MaterialLots.create({
        data: {
          materialId: d.materialId,
          supplierId: d.supplierId || null,
          internalLotNumber: d.internalLotNumber,
          supplierLotNumber: d.supplierLotNumber || null,
          mfgDate: d.mfgDate ? new Date(d.mfgDate) : null,
          expiryDate: d.expiryDate ? new Date(d.expiryDate) : null,
          storageLocation: d.storageLocation || null,
          coaRef: d.coaRef || null,
          // Always start as QC_PENDING — never auto-approved!
          qcStatus: "QC_PENDING",
          createdBy: actor.id,
        },
      });
      await tx.erp_StockLedger.create({
        data: {
          lotId: createdLot.id,
          materialId: d.materialId,
          txnType: "RECEIPT",
          qtyDelta: deltas.qtyDelta,
          reservedDelta: deltas.reservedDelta,
          uomId: d.uomId,
          referenceType: "MANUAL_RECEIPT",
          reason: d.reason || "Opening / manual lot receipt",
          createdBy: actor.id,
        },
      });
      return createdLot;
    });

    await writeAuditLog({
      entityType: "material_lot",
      entityId: lot.id,
      action: "created",
      changes: [
        { field: "internalLotNumber", old: null, new: lot.internalLotNumber },
        { field: "qcStatus", old: null, new: "QC_PENDING" },
      ],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/inventory", "page");
    return { ok: true as const, data: lot };
  } catch (err) {
    console.error("[RECEIVE_MATERIAL_LOT]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to receive lot") };
  }
}

/**
 * Append-only stock ledger movement protected by a PostgreSQL FOR UPDATE row
 * lock on `erp_MaterialLots` so concurrent issues can never over-draw a lot.
 */
export async function postStockMovement(raw: z.input<typeof movementSchema>) {
  let actor;
  try {
    actor = await requirePermission("inventory", "edit");
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }

  const parsed = movementSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid stock movement" };
  }
  const d = parsed.data;

  let deltas;
  try {
    deltas = computeLedgerDeltas(d.txnType, d.quantity);
  } catch (err) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Invalid quantity" };
  }

  try {
    const result = await prismadb.$transaction(async (tx) => {
      // Serialize concurrent stock mutations for this lot via row lock
      const locked = (await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "erp_MaterialLots" WHERE "id" = ${d.lotId}::uuid FOR UPDATE
      `) ?? [];
      if (locked.length === 0) throw new Error("NOT_FOUND");

      const lot = await tx.erp_MaterialLots.findUnique({
        where: { id: d.lotId },
        include: {
          material: { select: { id: true, uomId: true } },
          ledgerEntries: { select: { qtyDelta: true, reservedDelta: true } },
        },
      });
      if (!lot) throw new Error("NOT_FOUND");

      const currentBalance = computeLotBalance(lot.ledgerEntries);
      const check = validateStockMovement(currentBalance, deltas);
      if (!check.ok) {
        throw new Error(`INSUFFICIENT:${check.error}`);
      }

      const entry = await tx.erp_StockLedger.create({
        data: {
          lotId: lot.id,
          materialId: lot.materialId,
          txnType: d.txnType,
          qtyDelta: deltas.qtyDelta,
          reservedDelta: deltas.reservedDelta,
          uomId: lot.material.uomId,
          referenceType: d.referenceType || "MANUAL",
          referenceId: d.referenceId || null,
          reason: d.reason,
          createdBy: actor.id,
        },
      });

      return { entry, balance: check.next };
    });

    await writeAuditLog({
      entityType: "stock_ledger",
      entityId: result.entry.id,
      action: "created",
      changes: [
        { field: "txnType", old: null, new: d.txnType },
        { field: "qtyDelta", old: null, new: deltas.qtyDelta.toString() },
        { field: "reason", old: null, new: d.reason },
      ],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/erp/inventory", "page");
    return {
      ok: true as const,
      entryId: result.entry.id,
      balance: {
        onHand: result.balance.onHand.toNumber(),
        reserved: result.balance.reserved.toNumber(),
        available: result.balance.available.toNumber(),
      },
    };
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return { ok: false as const, error: "Material lot not found." };
    }
    if (err instanceof Error && err.message.startsWith("INSUFFICIENT:")) {
      return { ok: false as const, error: err.message.replace("INSUFFICIENT:", "") };
    }
    console.error("[POST_STOCK_MOVEMENT]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to post stock movement") };
  }
}

export async function getLotLedger(lotId: string) {
  try {
    await requirePermission("inventory", "view");
  } catch (e) {
    if (e instanceof AuthenticationError) return { state: "error" as const, data: [], error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { state: "error" as const, data: [], error: "Forbidden" };
    throw e;
  }
  try {
    const rows = await prismadb.erp_StockLedger.findMany({
      where: { lotId },
      include: { uom: { select: { code: true } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return { state: "ok" as const, data: serializeDecimalsList(rows) };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    console.error("[GET_LOT_LEDGER]", err);
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load lot ledger") };
  }
}

export async function previewOpeningStockImport(formData: FormData) {
  try {
    await requirePermission("inventory", "create");
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { ok: false as const, error: "Please upload a CSV or XLSX file." };
  }
  if (file.size > 5 * 1024 * 1024) {
    return { ok: false as const, error: "File must be 5 MB or smaller." };
  }
  try {
    const rawRows = await parseSpreadsheetFile(file);
    const { valid, errors } = validateOpeningStockRows(rawRows);
    return { ok: true as const, valid, errors, totalRows: rawRows.length };
  } catch (err) {
    console.error("[PREVIEW_OPENING_STOCK_IMPORT]", err);
    return { ok: false as const, error: "Could not parse spreadsheet file." };
  }
}

export async function commitOpeningStockImport(rows: OpeningStockImportRow[]) {
  let actor;
  try {
    actor = await requirePermission("inventory", "create");
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }

  let imported = 0;
  const skipped: Array<{ lot: string; reason: string }> = [];

  try {
    for (const row of rows) {
      const material = await prismadb.erp_Materials.findUnique({
        where: { code: row.material_code },
        select: { id: true, uomId: true },
      });
      if (!material) {
        skipped.push({ lot: row.internal_lot_number, reason: `Unknown material ${row.material_code}` });
        continue;
      }
      const existingLot = await prismadb.erp_MaterialLots.findUnique({
        where: { internalLotNumber: row.internal_lot_number },
        select: { id: true },
      });
      if (existingLot) {
        skipped.push({ lot: row.internal_lot_number, reason: "Lot already exists" });
        continue;
      }
      const supplier = row.supplier_code
        ? await prismadb.erp_Suppliers.findUnique({ where: { code: row.supplier_code }, select: { id: true } })
        : null;
      const uom = await prismadb.erp_UnitsOfMeasure.findUnique({
        where: { code: row.uom_code },
        select: { id: true },
      });
      const deltas = computeLedgerDeltas("RECEIPT", row.quantity);

      await prismadb.$transaction(async (tx) => {
        const lot = await tx.erp_MaterialLots.create({
          data: {
            materialId: material.id,
            supplierId: supplier?.id ?? null,
            internalLotNumber: row.internal_lot_number,
            supplierLotNumber: row.supplier_lot_number,
            mfgDate: row.mfg_date ? new Date(row.mfg_date) : null,
            expiryDate: row.expiry_date ? new Date(row.expiry_date) : null,
            storageLocation: row.storage_location,
            coaRef: row.coa_ref,
            // Imported opening stock ALWAYS starts as QC_PENDING
            qcStatus: "QC_PENDING",
            createdBy: actor.id,
          },
        });
        await tx.erp_StockLedger.create({
          data: {
            lotId: lot.id,
            materialId: material.id,
            txnType: "RECEIPT",
            qtyDelta: deltas.qtyDelta,
            reservedDelta: deltas.reservedDelta,
            uomId: uom?.id ?? material.uomId,
            referenceType: "OPENING_STOCK_IMPORT",
            reason: "Opening stock CSV/XLSX import (QC Pending)",
            createdBy: actor.id,
          },
        });
      });
      imported++;
    }
    revalidatePath("/[locale]/(routes)/erp/inventory", "page");
    return { ok: true as const, imported, skipped };
  } catch (err) {
    console.error("[COMMIT_OPENING_STOCK_IMPORT]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Opening stock import failed") };
  }
}
