-- Phase 6: Production Planning, Procurement, Partial GRN & Incoming QC (additive only)

DO $$ BEGIN
  CREATE TYPE "erp_PlanSourceType" AS ENUM ('SALES_ORDER', 'INTERNAL');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "erp_PlanStatus" AS ENUM ('DRAFT', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "erp_ProductionOrderStatus" AS ENUM ('PLANNED', 'MATERIAL_RESERVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "erp_PrStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'CONVERTED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "erp_PoStatus" AS ENUM ('DRAFT', 'APPROVED', 'ISSUED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "erp_GrnStatus" AS ENUM ('PENDING_QC', 'QC_PARTIAL', 'QC_COMPLETED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Production Plans
CREATE TABLE IF NOT EXISTS "erp_ProductionPlans" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "planNumber" TEXT NOT NULL,
  "sourceType" "erp_PlanSourceType" NOT NULL DEFAULT 'SALES_ORDER',
  "orderId" UUID,
  "status" "erp_PlanStatus" NOT NULL DEFAULT 'DRAFT',
  "assignedTo" UUID,
  "plannedStartDate" TIMESTAMP(3),
  "plannedEndDate" TIMESTAMP(3),
  "actualStartDate" TIMESTAMP(3),
  "actualEndDate" TIMESTAMP(3),
  "reason" TEXT,
  "notes" TEXT,
  "createdBy" UUID,
  "updatedBy" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "erp_ProductionPlans_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "erp_ProductionPlans_planNumber_key" ON "erp_ProductionPlans"("planNumber");
CREATE INDEX IF NOT EXISTS "erp_ProductionPlans_status_idx" ON "erp_ProductionPlans"("status");
CREATE INDEX IF NOT EXISTS "erp_ProductionPlans_orderId_idx" ON "erp_ProductionPlans"("orderId");

CREATE TABLE IF NOT EXISTS "erp_ProductionPlanLines" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "planId" UUID NOT NULL,
  "productId" UUID NOT NULL,
  "formulationId" UUID NOT NULL,
  "formulaVersion" INTEGER NOT NULL,
  "standardBatchSize" DECIMAL(18,3) NOT NULL,
  "batchSize" DECIMAL(18,3) NOT NULL,
  "batchCount" INTEGER NOT NULL DEFAULT 1,
  "totalPlannedQty" DECIMAL(18,3) NOT NULL,
  "uomId" UUID NOT NULL,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "erp_ProductionPlanLines_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "erp_ProductionPlanLines_planId_idx" ON "erp_ProductionPlanLines"("planId");
CREATE INDEX IF NOT EXISTS "erp_ProductionPlanLines_productId_idx" ON "erp_ProductionPlanLines"("productId");

-- Immutable snapshot of scaled BOM requirements onto the plan
CREATE TABLE IF NOT EXISTS "erp_PlanRequirements" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "planId" UUID NOT NULL,
  "planLineId" UUID NOT NULL,
  "materialId" UUID NOT NULL,
  "materialCode" TEXT NOT NULL,
  "materialName" TEXT NOT NULL,
  "kind" "crm_MaterialKind" NOT NULL,
  "baseQty" DECIMAL(18,4) NOT NULL,
  "scaledQty" DECIMAL(18,4) NOT NULL,
  "wastagePct" DECIMAL(5,2) NOT NULL DEFAULT 0,
  "wastageQty" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "requiredQty" DECIMAL(18,4) NOT NULL,
  "reservedQty" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "uomId" UUID NOT NULL,
  "uomCode" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "erp_PlanRequirements_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "erp_PlanRequirements_planId_idx" ON "erp_PlanRequirements"("planId");
CREATE INDEX IF NOT EXISTS "erp_PlanRequirements_planLineId_idx" ON "erp_PlanRequirements"("planLineId");
CREATE INDEX IF NOT EXISTS "erp_PlanRequirements_materialId_idx" ON "erp_PlanRequirements"("materialId");

-- Production Orders (generated once per plan line via @unique planLineId)
CREATE TABLE IF NOT EXISTS "erp_ProductionOrders" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "productionOrderNumber" TEXT NOT NULL,
  "planLineId" UUID NOT NULL,
  "orderId" UUID,
  "productId" UUID NOT NULL,
  "formulationId" UUID NOT NULL,
  "batchSize" DECIMAL(18,3) NOT NULL,
  "batchCount" INTEGER NOT NULL DEFAULT 1,
  "totalPlannedQty" DECIMAL(18,3) NOT NULL,
  "uomId" UUID NOT NULL,
  "status" "erp_ProductionOrderStatus" NOT NULL DEFAULT 'PLANNED',
  "assignedTo" UUID,
  "plannedStartDate" TIMESTAMP(3),
  "plannedEndDate" TIMESTAMP(3),
  "actualStartDate" TIMESTAMP(3),
  "actualEndDate" TIMESTAMP(3),
  "notes" TEXT,
  "createdBy" UUID,
  "updatedBy" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "erp_ProductionOrders_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "erp_ProductionOrders_productionOrderNumber_key" ON "erp_ProductionOrders"("productionOrderNumber");
CREATE UNIQUE INDEX IF NOT EXISTS "erp_ProductionOrders_planLineId_key" ON "erp_ProductionOrders"("planLineId");
CREATE INDEX IF NOT EXISTS "erp_ProductionOrders_status_idx" ON "erp_ProductionOrders"("status");
CREATE INDEX IF NOT EXISTS "erp_ProductionOrders_orderId_idx" ON "erp_ProductionOrders"("orderId");

-- Purchase Requisitions
CREATE TABLE IF NOT EXISTS "erp_PurchaseRequisitions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "prNumber" TEXT NOT NULL,
  "planId" UUID,
  "status" "erp_PrStatus" NOT NULL DEFAULT 'DRAFT',
  "requestedBy" UUID,
  "approvedBy" UUID,
  "approvedAt" TIMESTAMP(3),
  "rejectionReason" TEXT,
  "neededByDate" TIMESTAMP(3),
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "erp_PurchaseRequisitions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "erp_PurchaseRequisitions_prNumber_key" ON "erp_PurchaseRequisitions"("prNumber");
CREATE INDEX IF NOT EXISTS "erp_PurchaseRequisitions_status_idx" ON "erp_PurchaseRequisitions"("status");
CREATE INDEX IF NOT EXISTS "erp_PurchaseRequisitions_planId_idx" ON "erp_PurchaseRequisitions"("planId");

CREATE TABLE IF NOT EXISTS "erp_PurchaseRequisitionLines" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "prId" UUID NOT NULL,
  "materialId" UUID NOT NULL,
  "quantity" DECIMAL(18,4) NOT NULL,
  "uomId" UUID NOT NULL,
  "notes" TEXT,
  CONSTRAINT "erp_PurchaseRequisitionLines_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "erp_PurchaseRequisitionLines_prId_idx" ON "erp_PurchaseRequisitionLines"("prId");
CREATE INDEX IF NOT EXISTS "erp_PurchaseRequisitionLines_materialId_idx" ON "erp_PurchaseRequisitionLines"("materialId");

-- Purchase Orders
CREATE TABLE IF NOT EXISTS "erp_PurchaseOrders" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "poNumber" TEXT NOT NULL,
  "supplierId" UUID NOT NULL,
  "sourcePrId" UUID,
  "supplierRef" TEXT,
  "status" "erp_PoStatus" NOT NULL DEFAULT 'DRAFT',
  "deliveryStatus" TEXT NOT NULL DEFAULT 'PENDING',
  "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
  "expectedDeliveryDate" TIMESTAMP(3),
  "actualDeliveryDate" TIMESTAMP(3),
  "subtotal" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "taxTotal" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "grandTotal" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "notes" TEXT,
  "approvedBy" UUID,
  "approvedAt" TIMESTAMP(3),
  "createdBy" UUID,
  "updatedBy" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "erp_PurchaseOrders_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "erp_PurchaseOrders_poNumber_key" ON "erp_PurchaseOrders"("poNumber");
CREATE UNIQUE INDEX IF NOT EXISTS "erp_PurchaseOrders_sourcePrId_key" ON "erp_PurchaseOrders"("sourcePrId");
CREATE INDEX IF NOT EXISTS "erp_PurchaseOrders_supplierId_idx" ON "erp_PurchaseOrders"("supplierId");
CREATE INDEX IF NOT EXISTS "erp_PurchaseOrders_status_idx" ON "erp_PurchaseOrders"("status");

CREATE TABLE IF NOT EXISTS "erp_PurchaseOrderLines" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "poId" UUID NOT NULL,
  "materialId" UUID NOT NULL,
  "orderedQty" DECIMAL(18,4) NOT NULL,
  "receivedQty" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "uomId" UUID NOT NULL,
  "unitRate" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "taxPct" DECIMAL(5,2) NOT NULL DEFAULT 0,
  "lineSubtotal" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "lineTax" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "lineTotal" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "notes" TEXT,
  CONSTRAINT "erp_PurchaseOrderLines_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "erp_PurchaseOrderLines_poId_idx" ON "erp_PurchaseOrderLines"("poId");
CREATE INDEX IF NOT EXISTS "erp_PurchaseOrderLines_materialId_idx" ON "erp_PurchaseOrderLines"("materialId");

-- Goods Receipts (GRN — partial receipts allowed)
CREATE TABLE IF NOT EXISTS "erp_GoodsReceipts" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "grnNumber" TEXT NOT NULL,
  "poId" UUID NOT NULL,
  "supplierId" UUID NOT NULL,
  "challanNumber" TEXT,
  "receivedDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "status" "erp_GrnStatus" NOT NULL DEFAULT 'PENDING_QC',
  "notes" TEXT,
  "receivedBy" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "erp_GoodsReceipts_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "erp_GoodsReceipts_grnNumber_key" ON "erp_GoodsReceipts"("grnNumber");
CREATE INDEX IF NOT EXISTS "erp_GoodsReceipts_poId_idx" ON "erp_GoodsReceipts"("poId");
CREATE INDEX IF NOT EXISTS "erp_GoodsReceipts_status_idx" ON "erp_GoodsReceipts"("status");

CREATE TABLE IF NOT EXISTS "erp_GoodsReceiptLines" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "grnId" UUID NOT NULL,
  "poLineId" UUID NOT NULL,
  "materialId" UUID NOT NULL,
  "lotId" UUID NOT NULL,
  "receivedQty" DECIMAL(18,4) NOT NULL,
  "uomId" UUID NOT NULL,
  "supplierLotNumber" TEXT,
  "mfgDate" TIMESTAMP(3),
  "expiryDate" TIMESTAMP(3),
  "coaRef" TEXT,
  "storageLocation" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "erp_GoodsReceiptLines_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "erp_GoodsReceiptLines_grnId_idx" ON "erp_GoodsReceiptLines"("grnId");
CREATE INDEX IF NOT EXISTS "erp_GoodsReceiptLines_poLineId_idx" ON "erp_GoodsReceiptLines"("poLineId");
CREATE INDEX IF NOT EXISTS "erp_GoodsReceiptLines_lotId_idx" ON "erp_GoodsReceiptLines"("lotId");

-- Foreign Keys (idempotent guards)
DO $$ BEGIN
  ALTER TABLE "erp_ProductionPlans" ADD CONSTRAINT "erp_ProductionPlans_orderId_fkey"
    FOREIGN KEY ("orderId") REFERENCES "crm_Orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_ProductionPlanLines" ADD CONSTRAINT "erp_ProductionPlanLines_planId_fkey"
    FOREIGN KEY ("planId") REFERENCES "erp_ProductionPlans"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_ProductionPlanLines" ADD CONSTRAINT "erp_ProductionPlanLines_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "crm_Products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_ProductionPlanLines" ADD CONSTRAINT "erp_ProductionPlanLines_formulationId_fkey"
    FOREIGN KEY ("formulationId") REFERENCES "erp_Formulations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_ProductionPlanLines" ADD CONSTRAINT "erp_ProductionPlanLines_uomId_fkey"
    FOREIGN KEY ("uomId") REFERENCES "erp_UnitsOfMeasure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_PlanRequirements" ADD CONSTRAINT "erp_PlanRequirements_planId_fkey"
    FOREIGN KEY ("planId") REFERENCES "erp_ProductionPlans"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_PlanRequirements" ADD CONSTRAINT "erp_PlanRequirements_planLineId_fkey"
    FOREIGN KEY ("planLineId") REFERENCES "erp_ProductionPlanLines"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_PlanRequirements" ADD CONSTRAINT "erp_PlanRequirements_materialId_fkey"
    FOREIGN KEY ("materialId") REFERENCES "erp_Materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_PlanRequirements" ADD CONSTRAINT "erp_PlanRequirements_uomId_fkey"
    FOREIGN KEY ("uomId") REFERENCES "erp_UnitsOfMeasure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_ProductionOrders" ADD CONSTRAINT "erp_ProductionOrders_planLineId_fkey"
    FOREIGN KEY ("planLineId") REFERENCES "erp_ProductionPlanLines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_ProductionOrders" ADD CONSTRAINT "erp_ProductionOrders_orderId_fkey"
    FOREIGN KEY ("orderId") REFERENCES "crm_Orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_ProductionOrders" ADD CONSTRAINT "erp_ProductionOrders_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "crm_Products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_ProductionOrders" ADD CONSTRAINT "erp_ProductionOrders_formulationId_fkey"
    FOREIGN KEY ("formulationId") REFERENCES "erp_Formulations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_ProductionOrders" ADD CONSTRAINT "erp_ProductionOrders_uomId_fkey"
    FOREIGN KEY ("uomId") REFERENCES "erp_UnitsOfMeasure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_PurchaseRequisitions" ADD CONSTRAINT "erp_PurchaseRequisitions_planId_fkey"
    FOREIGN KEY ("planId") REFERENCES "erp_ProductionPlans"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_PurchaseRequisitionLines" ADD CONSTRAINT "erp_PurchaseRequisitionLines_prId_fkey"
    FOREIGN KEY ("prId") REFERENCES "erp_PurchaseRequisitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_PurchaseRequisitionLines" ADD CONSTRAINT "erp_PurchaseRequisitionLines_materialId_fkey"
    FOREIGN KEY ("materialId") REFERENCES "erp_Materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_PurchaseRequisitionLines" ADD CONSTRAINT "erp_PurchaseRequisitionLines_uomId_fkey"
    FOREIGN KEY ("uomId") REFERENCES "erp_UnitsOfMeasure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_PurchaseOrders" ADD CONSTRAINT "erp_PurchaseOrders_supplierId_fkey"
    FOREIGN KEY ("supplierId") REFERENCES "erp_Suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_PurchaseOrders" ADD CONSTRAINT "erp_PurchaseOrders_sourcePrId_fkey"
    FOREIGN KEY ("sourcePrId") REFERENCES "erp_PurchaseRequisitions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_PurchaseOrderLines" ADD CONSTRAINT "erp_PurchaseOrderLines_poId_fkey"
    FOREIGN KEY ("poId") REFERENCES "erp_PurchaseOrders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_PurchaseOrderLines" ADD CONSTRAINT "erp_PurchaseOrderLines_materialId_fkey"
    FOREIGN KEY ("materialId") REFERENCES "erp_Materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_PurchaseOrderLines" ADD CONSTRAINT "erp_PurchaseOrderLines_uomId_fkey"
    FOREIGN KEY ("uomId") REFERENCES "erp_UnitsOfMeasure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_GoodsReceipts" ADD CONSTRAINT "erp_GoodsReceipts_poId_fkey"
    FOREIGN KEY ("poId") REFERENCES "erp_PurchaseOrders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_GoodsReceipts" ADD CONSTRAINT "erp_GoodsReceipts_supplierId_fkey"
    FOREIGN KEY ("supplierId") REFERENCES "erp_Suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_GoodsReceiptLines" ADD CONSTRAINT "erp_GoodsReceiptLines_grnId_fkey"
    FOREIGN KEY ("grnId") REFERENCES "erp_GoodsReceipts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_GoodsReceiptLines" ADD CONSTRAINT "erp_GoodsReceiptLines_poLineId_fkey"
    FOREIGN KEY ("poLineId") REFERENCES "erp_PurchaseOrderLines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_GoodsReceiptLines" ADD CONSTRAINT "erp_GoodsReceiptLines_materialId_fkey"
    FOREIGN KEY ("materialId") REFERENCES "erp_Materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_GoodsReceiptLines" ADD CONSTRAINT "erp_GoodsReceiptLines_lotId_fkey"
    FOREIGN KEY ("lotId") REFERENCES "erp_MaterialLots"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "erp_GoodsReceiptLines" ADD CONSTRAINT "erp_GoodsReceiptLines_uomId_fkey"
    FOREIGN KEY ("uomId") REFERENCES "erp_UnitsOfMeasure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
