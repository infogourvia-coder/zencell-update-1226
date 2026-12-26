-- Phase 7: Material Requisition/Issue/Reconciliation & Extended Batch Manufacturing (additive & safe)

-- 1. Pre-check for duplicate batch_number BEFORE adding global unique constraint.
--    Reports duplicates and aborts cleanly — NEVER renames existing data automatically.
DO $$
DECLARE
  dup_list TEXT;
BEGIN
  SELECT string_agg("batch_number" || ' (x' || cnt::text || ')', ', ')
  INTO dup_list
  FROM (
    SELECT "batch_number", COUNT(*) AS cnt
    FROM "crm_ManufacturingBatches"
    GROUP BY "batch_number"
    HAVING COUNT(*) > 1
  ) d;
  IF dup_list IS NOT NULL THEN
    RAISE EXCEPTION 'Phase 7 aborted: duplicate batch_number values found in crm_ManufacturingBatches: %. Please review and resolve manually; no rows were renamed.', dup_list;
  END IF;
END $$;

DO $$ BEGIN
  CREATE TYPE "erp_BatchStatus" AS ENUM ('PLANNED', 'IN_PROGRESS', 'COMPLETED', 'ON_HOLD', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "erp_MrStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'PARTIALLY_ISSUED', 'ISSUED', 'RECONCILED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "erp_IpcStatus" AS ENUM ('PENDING', 'PASS', 'FAIL');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Safely extend crm_ManufacturingBatches: make orderId optional for internal production
--    and enforce globally unique batch_number. Existing crm_ManufacturingStage enum untouched.
ALTER TABLE "crm_ManufacturingBatches" ALTER COLUMN "orderId" DROP NOT NULL;

ALTER TABLE "crm_ManufacturingBatches" DROP CONSTRAINT IF EXISTS "crm_ManufacturingBatches_orderId_fkey";
ALTER TABLE "crm_ManufacturingBatches"
  ADD CONSTRAINT "crm_ManufacturingBatches_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "crm_Orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

DROP INDEX IF EXISTS "crm_ManufacturingBatches_orderId_batch_number_key";
DROP INDEX IF EXISTS "crm_ManufacturingBatches_batch_number_idx";
CREATE UNIQUE INDEX IF NOT EXISTS "crm_ManufacturingBatches_batch_number_key"
  ON "crm_ManufacturingBatches"("batch_number");

ALTER TABLE "crm_ManufacturingBatches"
  ADD COLUMN IF NOT EXISTS "productionOrderId" UUID,
  ADD COLUMN IF NOT EXISTS "formulationId" UUID,
  ADD COLUMN IF NOT EXISTS "formulaVersion" INTEGER,
  ADD COLUMN IF NOT EXISTS "operatorId" UUID,
  ADD COLUMN IF NOT EXISTS "reviewerId" UUID,
  ADD COLUMN IF NOT EXISTS "startedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "completedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "actualYieldPct" DECIMAL(7,2),
  ADD COLUMN IF NOT EXISTS "deviationsNote" TEXT,
  ADD COLUMN IF NOT EXISTS "status" "erp_BatchStatus" NOT NULL DEFAULT 'PLANNED';

CREATE INDEX IF NOT EXISTS "crm_ManufacturingBatches_productionOrderId_idx"
  ON "crm_ManufacturingBatches"("productionOrderId");
CREATE INDEX IF NOT EXISTS "crm_ManufacturingBatches_status_idx"
  ON "crm_ManufacturingBatches"("status");

-- 3. Material Requisitions (Production Order / Batch -> Requisition -> Review -> Issue -> Reconciliation)
CREATE TABLE IF NOT EXISTS "erp_MaterialRequisitions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "mrNumber" TEXT NOT NULL,
  "productionOrderId" UUID,
  "batchId" UUID,
  "status" "erp_MrStatus" NOT NULL DEFAULT 'DRAFT',
  "requestedBy" UUID,
  "reviewedBy" UUID,
  "reviewedAt" TIMESTAMP(3),
  "reviewNotes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "erp_MaterialRequisitions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "erp_MaterialRequisitions_mrNumber_key" ON "erp_MaterialRequisitions"("mrNumber");
CREATE INDEX IF NOT EXISTS "erp_MaterialRequisitions_status_idx" ON "erp_MaterialRequisitions"("status");
CREATE INDEX IF NOT EXISTS "erp_MaterialRequisitions_productionOrderId_idx" ON "erp_MaterialRequisitions"("productionOrderId");
CREATE INDEX IF NOT EXISTS "erp_MaterialRequisitions_batchId_idx" ON "erp_MaterialRequisitions"("batchId");

CREATE TABLE IF NOT EXISTS "erp_MaterialRequisitionLines" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "mrId" UUID NOT NULL,
  "materialId" UUID NOT NULL,
  "requestedQty" DECIMAL(18,4) NOT NULL,
  "issuedQty" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "uomId" UUID NOT NULL,
  "notes" TEXT,
  CONSTRAINT "erp_MaterialRequisitionLines_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "erp_MaterialRequisitionLines_mrId_idx" ON "erp_MaterialRequisitionLines"("mrId");
CREATE INDEX IF NOT EXISTS "erp_MaterialRequisitionLines_materialId_idx" ON "erp_MaterialRequisitionLines"("materialId");

-- 4. Lot-level Material Issues, Consumption, Returns, Wastage & Variance Reconciliation
CREATE TABLE IF NOT EXISTS "erp_MaterialIssues" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "mrId" UUID NOT NULL,
  "batchId" UUID,
  "issuedBy" UUID,
  "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "erp_MaterialIssues_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "erp_MaterialIssues_mrId_idx" ON "erp_MaterialIssues"("mrId");
CREATE INDEX IF NOT EXISTS "erp_MaterialIssues_batchId_idx" ON "erp_MaterialIssues"("batchId");

CREATE TABLE IF NOT EXISTS "erp_MaterialIssueLines" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "issueId" UUID NOT NULL,
  "mrLineId" UUID NOT NULL,
  "materialId" UUID NOT NULL,
  "lotId" UUID NOT NULL,
  "uomId" UUID NOT NULL,
  "issuedQty" DECIMAL(18,4) NOT NULL,
  "consumedQty" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "returnedQty" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "wastageQty" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "adjustedQty" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "varianceQty" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "varianceReason" TEXT,
  "varianceApprovedBy" UUID,
  "varianceApprovedAt" TIMESTAMP(3),
  "reconciled" BOOLEAN NOT NULL DEFAULT false,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "erp_MaterialIssueLines_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "erp_MaterialIssueLines_issueId_idx" ON "erp_MaterialIssueLines"("issueId");
CREATE INDEX IF NOT EXISTS "erp_MaterialIssueLines_mrLineId_idx" ON "erp_MaterialIssueLines"("mrLineId");
CREATE INDEX IF NOT EXISTS "erp_MaterialIssueLines_lotId_idx" ON "erp_MaterialIssueLines"("lotId");

-- 5. Configurable stages per product or dosage form + in-process checks (reuses crm_BatchStageProgress)
CREATE TABLE IF NOT EXISTS "erp_StageConfigs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "productId" UUID,
  "dosageForm" TEXT,
  "stage" "crm_ManufacturingStage" NOT NULL,
  "materialKind" "crm_MaterialKind" NOT NULL DEFAULT 'RM',
  "label" TEXT NOT NULL,
  "checkPrompt" TEXT,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "erp_StageConfigs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "erp_StageConfigs_productId_idx" ON "erp_StageConfigs"("productId");
CREATE INDEX IF NOT EXISTS "erp_StageConfigs_dosageForm_idx" ON "erp_StageConfigs"("dosageForm");

CREATE TABLE IF NOT EXISTS "erp_BatchInProcessChecks" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "stageProgressId" UUID NOT NULL,
  "parameter" TEXT NOT NULL,
  "targetNote" TEXT,
  "actualValue" TEXT,
  "status" "erp_IpcStatus" NOT NULL DEFAULT 'PENDING',
  "remarks" TEXT,
  "checkedBy" UUID,
  "checkedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "erp_BatchInProcessChecks_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "erp_BatchInProcessChecks_stageProgressId_idx"
  ON "erp_BatchInProcessChecks"("stageProgressId");

-- Foreign keys (idempotent guards)
DO $$ BEGIN
  ALTER TABLE "crm_ManufacturingBatches" ADD CONSTRAINT "crm_ManufacturingBatches_productionOrderId_fkey"
    FOREIGN KEY ("productionOrderId") REFERENCES "erp_ProductionOrders"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "crm_ManufacturingBatches" ADD CONSTRAINT "crm_ManufacturingBatches_formulationId_fkey"
    FOREIGN KEY ("formulationId") REFERENCES "erp_Formulations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_MaterialRequisitions" ADD CONSTRAINT "erp_MaterialRequisitions_productionOrderId_fkey"
    FOREIGN KEY ("productionOrderId") REFERENCES "erp_ProductionOrders"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_MaterialRequisitions" ADD CONSTRAINT "erp_MaterialRequisitions_batchId_fkey"
    FOREIGN KEY ("batchId") REFERENCES "crm_ManufacturingBatches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_MaterialRequisitionLines" ADD CONSTRAINT "erp_MaterialRequisitionLines_mrId_fkey"
    FOREIGN KEY ("mrId") REFERENCES "erp_MaterialRequisitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_MaterialRequisitionLines" ADD CONSTRAINT "erp_MaterialRequisitionLines_materialId_fkey"
    FOREIGN KEY ("materialId") REFERENCES "erp_Materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_MaterialRequisitionLines" ADD CONSTRAINT "erp_MaterialRequisitionLines_uomId_fkey"
    FOREIGN KEY ("uomId") REFERENCES "erp_UnitsOfMeasure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_MaterialIssues" ADD CONSTRAINT "erp_MaterialIssues_mrId_fkey"
    FOREIGN KEY ("mrId") REFERENCES "erp_MaterialRequisitions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_MaterialIssues" ADD CONSTRAINT "erp_MaterialIssues_batchId_fkey"
    FOREIGN KEY ("batchId") REFERENCES "crm_ManufacturingBatches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_MaterialIssueLines" ADD CONSTRAINT "erp_MaterialIssueLines_issueId_fkey"
    FOREIGN KEY ("issueId") REFERENCES "erp_MaterialIssues"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_MaterialIssueLines" ADD CONSTRAINT "erp_MaterialIssueLines_mrLineId_fkey"
    FOREIGN KEY ("mrLineId") REFERENCES "erp_MaterialRequisitionLines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_MaterialIssueLines" ADD CONSTRAINT "erp_MaterialIssueLines_materialId_fkey"
    FOREIGN KEY ("materialId") REFERENCES "erp_Materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_MaterialIssueLines" ADD CONSTRAINT "erp_MaterialIssueLines_lotId_fkey"
    FOREIGN KEY ("lotId") REFERENCES "erp_MaterialLots"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_MaterialIssueLines" ADD CONSTRAINT "erp_MaterialIssueLines_uomId_fkey"
    FOREIGN KEY ("uomId") REFERENCES "erp_UnitsOfMeasure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_StageConfigs" ADD CONSTRAINT "erp_StageConfigs_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "crm_Products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_BatchInProcessChecks" ADD CONSTRAINT "erp_BatchInProcessChecks_stageProgressId_fkey"
    FOREIGN KEY ("stageProgressId") REFERENCES "crm_BatchStageProgress"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
