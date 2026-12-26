-- Phase 9: Packing Batches, Finished Goods Ledger, Partial Dispatch & Traceability (additive only)

DO $$ BEGIN
  CREATE TYPE "erp_FgTxnType" AS ENUM ('RECEIPT', 'ALLOCATE', 'UNALLOCATE', 'DISPATCH', 'RETURN', 'ADJUSTMENT');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Extend existing crm_Dispatches (do not duplicate)
ALTER TABLE "crm_Dispatches"
  ADD COLUMN IF NOT EXISTS "invoice_ref" TEXT,
  ADD COLUMN IF NOT EXISTS "delivered_date" TIMESTAMP(3);

-- Packing batches linked to bulk manufacturing batches
CREATE TABLE IF NOT EXISTS "erp_PackingBatches" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "packingBatchNumber" TEXT NOT NULL,
  "bulkBatchId" UUID NOT NULL,
  "productId" UUID,
  "packSize" TEXT,
  "artworkVersion" TEXT,
  "mfgDate" TIMESTAMP(3),
  "expDate" TIMESTAMP(3),
  "plannedPacks" DECIMAL(18,3) NOT NULL DEFAULT 0,
  "actualPacks" DECIMAL(18,3) NOT NULL DEFAULT 0,
  "consumedPacks" DECIMAL(18,3) NOT NULL DEFAULT 0,
  "rejectedPacks" DECIMAL(18,3) NOT NULL DEFAULT 0,
  "returnedPacks" DECIMAL(18,3) NOT NULL DEFAULT 0,
  "reconciled" BOOLEAN NOT NULL DEFAULT false,
  "reconciliationRemarks" TEXT,
  "qaStatus" "erp_QaDisposition" NOT NULL DEFAULT 'PENDING',
  "qaBy" UUID,
  "qaAt" TIMESTAMP(3),
  "qaRemarks" TEXT,
  "status" "erp_BatchStatus" NOT NULL DEFAULT 'PLANNED',
  "createdBy" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "erp_PackingBatches_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "erp_PackingBatches_packingBatchNumber_key"
  ON "erp_PackingBatches"("packingBatchNumber");
CREATE INDEX IF NOT EXISTS "erp_PackingBatches_bulkBatchId_idx" ON "erp_PackingBatches"("bulkBatchId");
CREATE INDEX IF NOT EXISTS "erp_PackingBatches_qaStatus_idx" ON "erp_PackingBatches"("qaStatus");

CREATE TABLE IF NOT EXISTS "erp_PackingPmLots" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "packingBatchId" UUID NOT NULL,
  "materialId" UUID NOT NULL,
  "lotId" UUID NOT NULL,
  "uomId" UUID NOT NULL,
  "issuedQty" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "consumedQty" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "rejectedQty" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "returnedQty" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "erp_PackingPmLots_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "erp_PackingPmLots_packingBatchId_idx" ON "erp_PackingPmLots"("packingBatchId");
CREATE INDEX IF NOT EXISTS "erp_PackingPmLots_lotId_idx" ON "erp_PackingPmLots"("lotId");

-- Append-only Finished Goods ledger per batch
CREATE TABLE IF NOT EXISTS "erp_FinishedGoodsLedger" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "batchId" UUID NOT NULL,
  "packingBatchId" UUID,
  "orderId" UUID,
  "dispatchId" UUID,
  "txnType" "erp_FgTxnType" NOT NULL,
  "qtyDelta" DECIMAL(18,3) NOT NULL DEFAULT 0,
  "allocatedDelta" DECIMAL(18,3) NOT NULL DEFAULT 0,
  "unit" TEXT,
  "referenceType" TEXT,
  "referenceId" TEXT,
  "reason" TEXT,
  "createdBy" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "erp_FinishedGoodsLedger_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "erp_FinishedGoodsLedger_batchId_idx" ON "erp_FinishedGoodsLedger"("batchId");
CREATE INDEX IF NOT EXISTS "erp_FinishedGoodsLedger_orderId_idx" ON "erp_FinishedGoodsLedger"("orderId");
CREATE INDEX IF NOT EXISTS "erp_FinishedGoodsLedger_dispatchId_idx" ON "erp_FinishedGoodsLedger"("dispatchId");

-- Foreign keys (idempotent guards)
DO $$ BEGIN
  ALTER TABLE "erp_PackingBatches" ADD CONSTRAINT "erp_PackingBatches_bulkBatchId_fkey"
    FOREIGN KEY ("bulkBatchId") REFERENCES "crm_ManufacturingBatches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_PackingBatches" ADD CONSTRAINT "erp_PackingBatches_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "crm_Products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_PackingPmLots" ADD CONSTRAINT "erp_PackingPmLots_packingBatchId_fkey"
    FOREIGN KEY ("packingBatchId") REFERENCES "erp_PackingBatches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_PackingPmLots" ADD CONSTRAINT "erp_PackingPmLots_materialId_fkey"
    FOREIGN KEY ("materialId") REFERENCES "erp_Materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_PackingPmLots" ADD CONSTRAINT "erp_PackingPmLots_lotId_fkey"
    FOREIGN KEY ("lotId") REFERENCES "erp_MaterialLots"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_PackingPmLots" ADD CONSTRAINT "erp_PackingPmLots_uomId_fkey"
    FOREIGN KEY ("uomId") REFERENCES "erp_UnitsOfMeasure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_FinishedGoodsLedger" ADD CONSTRAINT "erp_FinishedGoodsLedger_batchId_fkey"
    FOREIGN KEY ("batchId") REFERENCES "crm_ManufacturingBatches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_FinishedGoodsLedger" ADD CONSTRAINT "erp_FinishedGoodsLedger_packingBatchId_fkey"
    FOREIGN KEY ("packingBatchId") REFERENCES "erp_PackingBatches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_FinishedGoodsLedger" ADD CONSTRAINT "erp_FinishedGoodsLedger_orderId_fkey"
    FOREIGN KEY ("orderId") REFERENCES "crm_Orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_FinishedGoodsLedger" ADD CONSTRAINT "erp_FinishedGoodsLedger_dispatchId_fkey"
    FOREIGN KEY ("dispatchId") REFERENCES "crm_Dispatches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
