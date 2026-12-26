-- Phase 5: Masters, Versioned Formulations/BOM, Material Lots & Append-Only Stock Ledger (additive only)

-- Extend crm_Products (do not duplicate)
ALTER TABLE "crm_Products"
  ADD COLUMN IF NOT EXISTS "generic_name" TEXT,
  ADD COLUMN IF NOT EXISTS "brand_name" TEXT,
  ADD COLUMN IF NOT EXISTS "standard_batch_size" DECIMAL(18,3);

DO $$ BEGIN
  CREATE TYPE "erp_UomDimension" AS ENUM ('MASS', 'VOLUME', 'COUNT', 'LENGTH', 'OTHER');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "erp_FormulaStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED', 'RETIRED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "erp_MaterialQcStatus" AS ENUM ('QC_PENDING', 'APPROVED', 'REJECTED', 'HOLD');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "erp_StockTxnType" AS ENUM ('RECEIPT', 'RESERVE', 'UNRESERVE', 'ISSUE', 'RETURN', 'REJECT', 'WASTAGE', 'ADJUSTMENT');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "erp_UnitsOfMeasure" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "dimension" "erp_UomDimension" NOT NULL,
  "factorToBase" DECIMAL(18,6) NOT NULL,
  "isBase" BOOLEAN NOT NULL DEFAULT false,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "erp_UnitsOfMeasure_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "erp_UnitsOfMeasure_code_key" ON "erp_UnitsOfMeasure"("code");
CREATE INDEX IF NOT EXISTS "erp_UnitsOfMeasure_dimension_idx" ON "erp_UnitsOfMeasure"("dimension");

-- Seed standard SI/counting units only (no pharma formulations or limits)
INSERT INTO "erp_UnitsOfMeasure" ("code", "name", "dimension", "factorToBase", "isBase", "isActive")
VALUES
  ('KG', 'Kilogram', 'MASS', 1.000000, true, true),
  ('G', 'Gram', 'MASS', 0.001000, false, true),
  ('MG', 'Milligram', 'MASS', 0.000001, false, true),
  ('L', 'Litre', 'VOLUME', 1.000000, true, true),
  ('ML', 'Millilitre', 'VOLUME', 0.001000, false, true),
  ('NOS', 'Numbers', 'COUNT', 1.000000, true, true)
ON CONFLICT ("code") DO NOTHING;

CREATE TABLE IF NOT EXISTS "erp_Suppliers" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "contactName" TEXT,
  "email" TEXT,
  "phone" TEXT,
  "gstin" TEXT,
  "drugLicenseNo" TEXT,
  "address" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy" UUID,
  "updatedBy" UUID,
  CONSTRAINT "erp_Suppliers_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "erp_Suppliers_code_key" ON "erp_Suppliers"("code");
CREATE INDEX IF NOT EXISTS "erp_Suppliers_isActive_idx" ON "erp_Suppliers"("isActive");

CREATE TABLE IF NOT EXISTS "erp_Materials" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "kind" "crm_MaterialKind" NOT NULL,
  "uomId" UUID NOT NULL,
  "specRef" TEXT,
  "artworkRef" TEXT,
  "storageCondition" TEXT,
  "reorderLevel" DECIMAL(18,3),
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy" UUID,
  "updatedBy" UUID,
  CONSTRAINT "erp_Materials_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "erp_Materials_code_key" ON "erp_Materials"("code");
CREATE INDEX IF NOT EXISTS "erp_Materials_kind_isActive_idx" ON "erp_Materials"("kind", "isActive");

CREATE TABLE IF NOT EXISTS "erp_Formulations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "productId" UUID NOT NULL,
  "versionNumber" INTEGER NOT NULL DEFAULT 1,
  "status" "erp_FormulaStatus" NOT NULL DEFAULT 'DRAFT',
  "standardBatchSize" DECIMAL(18,3) NOT NULL,
  "uomId" UUID NOT NULL,
  "effectiveDate" TIMESTAMP(3),
  "revisionReason" TEXT,
  "parentId" UUID,
  "approvedBy" UUID,
  "approvedAt" TIMESTAMP(3),
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy" UUID,
  "updatedBy" UUID,
  CONSTRAINT "erp_Formulations_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "erp_Formulations_productId_versionNumber_key" ON "erp_Formulations"("productId", "versionNumber");
CREATE INDEX IF NOT EXISTS "erp_Formulations_status_idx" ON "erp_Formulations"("status");

CREATE TABLE IF NOT EXISTS "erp_FormulationLines" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "formulationId" UUID NOT NULL,
  "materialId" UUID NOT NULL,
  "kind" "crm_MaterialKind" NOT NULL,
  "quantity" DECIMAL(18,4) NOT NULL,
  "uomId" UUID NOT NULL,
  "wastagePct" DECIMAL(5,2) NOT NULL DEFAULT 0,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "notes" TEXT,
  CONSTRAINT "erp_FormulationLines_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "erp_FormulationLines_formulationId_idx" ON "erp_FormulationLines"("formulationId");
CREATE INDEX IF NOT EXISTS "erp_FormulationLines_materialId_idx" ON "erp_FormulationLines"("materialId");

CREATE TABLE IF NOT EXISTS "erp_MaterialLots" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "materialId" UUID NOT NULL,
  "supplierId" UUID,
  "internalLotNumber" TEXT NOT NULL,
  "supplierLotNumber" TEXT,
  "mfgDate" TIMESTAMP(3),
  "expiryDate" TIMESTAMP(3),
  "storageLocation" TEXT,
  "qcStatus" "erp_MaterialQcStatus" NOT NULL DEFAULT 'QC_PENDING',
  "coaRef" TEXT,
  "qcRemarks" TEXT,
  "qcBy" UUID,
  "qcAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy" UUID,
  CONSTRAINT "erp_MaterialLots_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "erp_MaterialLots_internalLotNumber_key" ON "erp_MaterialLots"("internalLotNumber");
CREATE INDEX IF NOT EXISTS "erp_MaterialLots_materialId_qcStatus_idx" ON "erp_MaterialLots"("materialId", "qcStatus");
CREATE INDEX IF NOT EXISTS "erp_MaterialLots_expiryDate_idx" ON "erp_MaterialLots"("expiryDate");

-- Append-only stock ledger: balances are derived via SUM(qtyDelta) and SUM(reservedDelta)
CREATE TABLE IF NOT EXISTS "erp_StockLedger" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "lotId" UUID NOT NULL,
  "materialId" UUID NOT NULL,
  "txnType" "erp_StockTxnType" NOT NULL,
  "qtyDelta" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "reservedDelta" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "uomId" UUID NOT NULL,
  "referenceType" TEXT,
  "referenceId" TEXT,
  "reason" TEXT,
  "createdBy" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "erp_StockLedger_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "erp_StockLedger_lotId_idx" ON "erp_StockLedger"("lotId");
CREATE INDEX IF NOT EXISTS "erp_StockLedger_materialId_idx" ON "erp_StockLedger"("materialId");
CREATE INDEX IF NOT EXISTS "erp_StockLedger_createdAt_idx" ON "erp_StockLedger"("createdAt");

-- Foreign keys (idempotent)
DO $$ BEGIN
  ALTER TABLE "erp_Materials" ADD CONSTRAINT "erp_Materials_uomId_fkey" FOREIGN KEY ("uomId") REFERENCES "erp_UnitsOfMeasure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "erp_Formulations" ADD CONSTRAINT "erp_Formulations_productId_fkey" FOREIGN KEY ("productId") REFERENCES "crm_Products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "erp_Formulations" ADD CONSTRAINT "erp_Formulations_uomId_fkey" FOREIGN KEY ("uomId") REFERENCES "erp_UnitsOfMeasure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "erp_FormulationLines" ADD CONSTRAINT "erp_FormulationLines_formulationId_fkey" FOREIGN KEY ("formulationId") REFERENCES "erp_Formulations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "erp_FormulationLines" ADD CONSTRAINT "erp_FormulationLines_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "erp_Materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "erp_FormulationLines" ADD CONSTRAINT "erp_FormulationLines_uomId_fkey" FOREIGN KEY ("uomId") REFERENCES "erp_UnitsOfMeasure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "erp_MaterialLots" ADD CONSTRAINT "erp_MaterialLots_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "erp_Materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "erp_MaterialLots" ADD CONSTRAINT "erp_MaterialLots_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "erp_Suppliers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "erp_StockLedger" ADD CONSTRAINT "erp_StockLedger_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "erp_MaterialLots"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "erp_StockLedger" ADD CONSTRAINT "erp_StockLedger_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "erp_Materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "erp_StockLedger" ADD CONSTRAINT "erp_StockLedger_uomId_fkey" FOREIGN KEY ("uomId") REFERENCES "erp_UnitsOfMeasure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
