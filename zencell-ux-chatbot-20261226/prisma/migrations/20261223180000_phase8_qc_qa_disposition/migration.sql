-- Phase 8: Quality Control Specifications, Inspections, Deviations/CAPA & QA Batch Disposition (additive only)

DO $$ BEGIN
  CREATE TYPE "erp_InspectionType" AS ENUM ('INCOMING', 'IN_PROCESS', 'FINISHED_PRODUCT');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "erp_InspectionStatus" AS ENUM ('PENDING', 'UNDER_REVIEW', 'PASS', 'FAIL');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "erp_QaDisposition" AS ENUM ('PENDING', 'HOLD', 'RELEASED', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "erp_DeviationSeverity" AS ENUM ('MINOR', 'MAJOR', 'CRITICAL');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "erp_DeviationStatus" AS ENUM ('OPEN', 'UNDER_INVESTIGATION', 'CLOSED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "erp_CapaStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'PENDING_REVIEW', 'CLOSED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Extend crm_ManufacturingBatches with authoritative QA disposition fields
ALTER TABLE "crm_ManufacturingBatches"
  ADD COLUMN IF NOT EXISTS "qaDisposition" "erp_QaDisposition" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS "qaDispositionBy" UUID,
  ADD COLUMN IF NOT EXISTS "qaDispositionAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "qaDispositionRemarks" TEXT;

CREATE INDEX IF NOT EXISTS "crm_ManufacturingBatches_qaDisposition_idx"
  ON "crm_ManufacturingBatches"("qaDisposition");

-- Append-only QA batch disposition history
CREATE TABLE IF NOT EXISTS "erp_BatchQaHistory" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "batchId" UUID NOT NULL,
  "fromDisposition" "erp_QaDisposition" NOT NULL,
  "toDisposition" "erp_QaDisposition" NOT NULL,
  "decidedBy" UUID NOT NULL,
  "decidedByName" TEXT,
  "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "remarks" TEXT NOT NULL,
  CONSTRAINT "erp_BatchQaHistory_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "erp_BatchQaHistory_batchId_idx" ON "erp_BatchQaHistory"("batchId");

-- Versioned Quality Specifications (entered by authorized staff — never auto-invented)
CREATE TABLE IF NOT EXISTS "erp_QualitySpecs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "code" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "specType" "erp_InspectionType" NOT NULL,
  "productId" UUID,
  "materialId" UUID,
  "versionNumber" INTEGER NOT NULL DEFAULT 1,
  "status" "erp_FormulaStatus" NOT NULL DEFAULT 'DRAFT',
  "effectiveDate" TIMESTAMP(3),
  "approvedBy" UUID,
  "approvedAt" TIMESTAMP(3),
  "notes" TEXT,
  "createdBy" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "erp_QualitySpecs_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "erp_QualitySpecs_code_versionNumber_key" ON "erp_QualitySpecs"("code", "versionNumber");
CREATE INDEX IF NOT EXISTS "erp_QualitySpecs_specType_idx" ON "erp_QualitySpecs"("specType");

CREATE TABLE IF NOT EXISTS "erp_QualitySpecParameters" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "specId" UUID NOT NULL,
  "parameterName" TEXT NOT NULL,
  "methodRef" TEXT,
  "limitText" TEXT,
  "unit" TEXT,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "erp_QualitySpecParameters_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "erp_QualitySpecParameters_specId_idx" ON "erp_QualitySpecParameters"("specId");

-- QC Inspections (Incoming, In-Process, Finished Product)
CREATE TABLE IF NOT EXISTS "erp_QcInspections" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "inspectionNumber" TEXT NOT NULL,
  "inspectionType" "erp_InspectionType" NOT NULL,
  "specId" UUID,
  "lotId" UUID,
  "batchId" UUID,
  "status" "erp_InspectionStatus" NOT NULL DEFAULT 'PENDING',
  "resultRemarks" TEXT,
  "inspectedBy" UUID,
  "inspectedAt" TIMESTAMP(3),
  "reviewedBy" UUID,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "erp_QcInspections_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "erp_QcInspections_inspectionNumber_key" ON "erp_QcInspections"("inspectionNumber");
CREATE INDEX IF NOT EXISTS "erp_QcInspections_status_idx" ON "erp_QcInspections"("status");
CREATE INDEX IF NOT EXISTS "erp_QcInspections_batchId_idx" ON "erp_QcInspections"("batchId");
CREATE INDEX IF NOT EXISTS "erp_QcInspections_lotId_idx" ON "erp_QcInspections"("lotId");

CREATE TABLE IF NOT EXISTS "erp_QcInspectionResults" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "inspectionId" UUID NOT NULL,
  "parameterName" TEXT NOT NULL,
  "limitText" TEXT,
  "actualValue" TEXT,
  "status" "erp_IpcStatus" NOT NULL DEFAULT 'PENDING',
  "remarks" TEXT,
  CONSTRAINT "erp_QcInspectionResults_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "erp_QcInspectionResults_inspectionId_idx" ON "erp_QcInspectionResults"("inspectionId");

-- Deviations & CAPA
CREATE TABLE IF NOT EXISTS "erp_Deviations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "deviationNumber" TEXT NOT NULL,
  "batchId" UUID,
  "lotId" UUID,
  "severity" "erp_DeviationSeverity" NOT NULL DEFAULT 'MINOR',
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "rootCause" TEXT,
  "ownerId" UUID,
  "dueDate" TIMESTAMP(3),
  "status" "erp_DeviationStatus" NOT NULL DEFAULT 'OPEN',
  "closureRemarks" TEXT,
  "closedBy" UUID,
  "closedAt" TIMESTAMP(3),
  "createdBy" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "erp_Deviations_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "erp_Deviations_deviationNumber_key" ON "erp_Deviations"("deviationNumber");
CREATE INDEX IF NOT EXISTS "erp_Deviations_status_idx" ON "erp_Deviations"("status");

CREATE TABLE IF NOT EXISTS "erp_Capas" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "capaNumber" TEXT NOT NULL,
  "deviationId" UUID,
  "actionType" TEXT NOT NULL DEFAULT 'CORRECTIVE',
  "actionPlan" TEXT NOT NULL,
  "ownerId" UUID,
  "dueDate" TIMESTAMP(3),
  "status" "erp_CapaStatus" NOT NULL DEFAULT 'OPEN',
  "closureRemarks" TEXT,
  "closedBy" UUID,
  "closedAt" TIMESTAMP(3),
  "createdBy" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "erp_Capas_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "erp_Capas_capaNumber_key" ON "erp_Capas"("capaNumber");
CREATE INDEX IF NOT EXISTS "erp_Capas_status_idx" ON "erp_Capas"("status");

-- Foreign keys (idempotent guards)
DO $$ BEGIN
  ALTER TABLE "erp_BatchQaHistory" ADD CONSTRAINT "erp_BatchQaHistory_batchId_fkey"
    FOREIGN KEY ("batchId") REFERENCES "crm_ManufacturingBatches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_QualitySpecs" ADD CONSTRAINT "erp_QualitySpecs_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "crm_Products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_QualitySpecs" ADD CONSTRAINT "erp_QualitySpecs_materialId_fkey"
    FOREIGN KEY ("materialId") REFERENCES "erp_Materials"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_QualitySpecParameters" ADD CONSTRAINT "erp_QualitySpecParameters_specId_fkey"
    FOREIGN KEY ("specId") REFERENCES "erp_QualitySpecs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_QcInspections" ADD CONSTRAINT "erp_QcInspections_specId_fkey"
    FOREIGN KEY ("specId") REFERENCES "erp_QualitySpecs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_QcInspections" ADD CONSTRAINT "erp_QcInspections_lotId_fkey"
    FOREIGN KEY ("lotId") REFERENCES "erp_MaterialLots"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_QcInspections" ADD CONSTRAINT "erp_QcInspections_batchId_fkey"
    FOREIGN KEY ("batchId") REFERENCES "crm_ManufacturingBatches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_QcInspectionResults" ADD CONSTRAINT "erp_QcInspectionResults_inspectionId_fkey"
    FOREIGN KEY ("inspectionId") REFERENCES "erp_QcInspections"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_Deviations" ADD CONSTRAINT "erp_Deviations_batchId_fkey"
    FOREIGN KEY ("batchId") REFERENCES "crm_ManufacturingBatches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_Deviations" ADD CONSTRAINT "erp_Deviations_lotId_fkey"
    FOREIGN KEY ("lotId") REFERENCES "erp_MaterialLots"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_Capas" ADD CONSTRAINT "erp_Capas_deviationId_fkey"
    FOREIGN KEY ("deviationId") REFERENCES "erp_Deviations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
