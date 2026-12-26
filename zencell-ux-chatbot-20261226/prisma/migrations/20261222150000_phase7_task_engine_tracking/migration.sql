-- Phase 7: Orders, Manufacturing, Task Engine & Live Product Tracking (additive only)
-- Creates Phase 7 base tables if not already present + workflow rules, order tasks, comments, history, QA release columns.

DO $$ BEGIN
  CREATE TYPE "crm_PartnerType" AS ENUM ('PCD','THIRD_PARTY_MANUFACTURER','EXPORT','HM','ARI','OTHER');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "crm_OrderStatus" AS ENUM ('DRAFT','SUBMITTED','CONFIRMED','IN_PRODUCTION','QC_PENDING','QC_HOLD','READY_FOR_DISPATCH','PARTIALLY_DISPATCHED','DELIVERED','CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "crm_ManufacturingStage" AS ENUM ('ORDER_CONFIRMED','RM_PROCUREMENT','RM_READY','PM_PROCUREMENT','PM_READY','MANUFACTURING','QC','QA_RELEASE','PACKING','FINISHED_GOODS','DISPATCH','DELIVERED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Ensure QA_RELEASE exists if enum was previously created without it
ALTER TYPE "crm_ManufacturingStage" ADD VALUE IF NOT EXISTS 'QA_RELEASE' AFTER 'QC';

DO $$ BEGIN
  CREATE TYPE "crm_StageStatus" AS ENUM ('NOT_STARTED','IN_PROGRESS','READY','COMPLETED','ON_HOLD','DELAYED','SKIPPED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "crm_MaterialKind" AS ENUM ('RM','PM');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "crm_OrderTaskStatus" AS ENUM ('NEW','ACCEPTED','IN_PROGRESS','BLOCKED','DONE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "crm_Partners" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "name" TEXT NOT NULL,
  "type" "crm_PartnerType" NOT NULL DEFAULT 'OTHER',
  "accountId" UUID,
  "contact_name" TEXT,
  "email" TEXT,
  "phone" TEXT,
  "state" TEXT,
  "district" TEXT,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "notes" TEXT,
  "__v" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy" UUID,
  "updatedBy" UUID,
  CONSTRAINT "crm_Partners_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "crm_Orders" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "order_number" TEXT NOT NULL,
  "status" "crm_OrderStatus" NOT NULL DEFAULT 'DRAFT',
  "accountId" UUID,
  "partnerId" UUID,
  "manufacturer_account_id" UUID,
  "source_enquiry_id" UUID,
  "assigned_to" UUID,
  "order_date" TIMESTAMP(3),
  "expected_dispatch_date" TIMESTAMP(3),
  "actual_dispatch_date" TIMESTAMP(3),
  "current_stage" "crm_ManufacturingStage",
  "stage_entered_at" TIMESTAMP(3),
  "qa_released" BOOLEAN NOT NULL DEFAULT false,
  "qa_released_at" TIMESTAMP(3),
  "qa_released_by" UUID,
  "qc_hold_reason" TEXT,
  "remarks" TEXT,
  "__v" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy" UUID,
  "updatedBy" UUID,
  CONSTRAINT "crm_Orders_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "crm_Orders"
  ADD COLUMN IF NOT EXISTS "current_stage" "crm_ManufacturingStage",
  ADD COLUMN IF NOT EXISTS "stage_entered_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "qa_released" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "qa_released_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "qa_released_by" UUID,
  ADD COLUMN IF NOT EXISTS "qc_hold_reason" TEXT;

CREATE TABLE IF NOT EXISTS "crm_OrderItems" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "orderId" UUID NOT NULL,
  "productId" UUID,
  "product_name" TEXT NOT NULL,
  "sku" TEXT,
  "quantity" DECIMAL(18,3) NOT NULL,
  "unit" TEXT,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "crm_OrderItems_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "crm_OrderStageHistory" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "orderId" UUID NOT NULL,
  "stage" "crm_ManufacturingStage" NOT NULL,
  "material_kind" "crm_MaterialKind",
  "status" "crm_StageStatus" NOT NULL DEFAULT 'NOT_STARTED',
  "notes" TEXT,
  "changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "changed_by" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "crm_OrderStageHistory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "crm_ManufacturingBatches" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "orderId" UUID NOT NULL,
  "productId" UUID,
  "batch_number" TEXT NOT NULL,
  "planned_qty" DECIMAL(18,3),
  "produced_qty" DECIMAL(18,3),
  "mfg_date" TIMESTAMP(3),
  "exp_date" TIMESTAMP(3),
  "qc_status" TEXT,
  "remarks" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy" UUID,
  CONSTRAINT "crm_ManufacturingBatches_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "crm_BatchStageProgress" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "batchId" UUID NOT NULL,
  "stage" "crm_ManufacturingStage" NOT NULL,
  "material_kind" "crm_MaterialKind" NOT NULL DEFAULT 'RM',
  "status" "crm_StageStatus" NOT NULL DEFAULT 'NOT_STARTED',
  "started_at" TIMESTAMP(3),
  "completed_at" TIMESTAMP(3),
  "notes" TEXT,
  "updated_by" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "crm_BatchStageProgress_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "crm_Dispatches" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "orderId" UUID NOT NULL,
  "dispatch_number" TEXT,
  "dispatch_date" TIMESTAMP(3),
  "status" TEXT DEFAULT 'PLANNED',
  "transporter" TEXT,
  "tracking_number" TEXT,
  "destination" TEXT,
  "remarks" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy" UUID,
  CONSTRAINT "crm_Dispatches_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "crm_DispatchItems" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "dispatchId" UUID NOT NULL,
  "batchId" UUID,
  "product_name" TEXT,
  "quantity" DECIMAL(18,3),
  "unit" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "crm_DispatchItems_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "crm_OrderWorkflowRules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "stage" "crm_ManufacturingStage" NOT NULL,
  "department" "StaffDepartment" NOT NULL,
  "default_assignee_id" UUID,
  "backup_assignee_id" UUID,
  "due_hours" INTEGER NOT NULL DEFAULT 24,
  "parallel_group" TEXT,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "crm_OrderWorkflowRules_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "crm_OrderTasks" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "orderId" UUID NOT NULL,
  "batchId" UUID,
  "stage" "crm_ManufacturingStage" NOT NULL,
  "material_kind" "crm_MaterialKind",
  "parallel_group" TEXT,
  "department" "StaffDepartment" NOT NULL,
  "title" TEXT NOT NULL,
  "product_summary" TEXT,
  "quantity" DECIMAL(18,3),
  "unit" TEXT,
  "priority" TEXT NOT NULL DEFAULT 'NORMAL',
  "status" "crm_OrderTaskStatus" NOT NULL DEFAULT 'NEW',
  "assigned_to" UUID,
  "backup_assignee_id" UUID,
  "due_at" TIMESTAMP(3),
  "started_at" TIMESTAMP(3),
  "completed_at" TIMESTAMP(3),
  "blocked_reason" TEXT,
  "file_key" TEXT,
  "file_name" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy" UUID,
  "updatedBy" UUID,
  CONSTRAINT "crm_OrderTasks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "crm_OrderTaskComments" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "taskId" UUID NOT NULL,
  "author_id" UUID,
  "author_name" TEXT,
  "body" TEXT NOT NULL,
  "file_key" TEXT,
  "file_name" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "crm_OrderTaskComments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "crm_OrderTaskHistory" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "taskId" UUID NOT NULL,
  "actor_id" UUID,
  "actor_name" TEXT,
  "action" TEXT NOT NULL,
  "from_status" "crm_OrderTaskStatus",
  "to_status" "crm_OrderTaskStatus",
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "crm_OrderTaskHistory_pkey" PRIMARY KEY ("id")
);

-- Indexes & unique keys
CREATE UNIQUE INDEX IF NOT EXISTS "crm_Orders_order_number_key" ON "crm_Orders"("order_number");
CREATE UNIQUE INDEX IF NOT EXISTS "crm_ManufacturingBatches_orderId_batch_number_key" ON "crm_ManufacturingBatches"("orderId", "batch_number");
CREATE UNIQUE INDEX IF NOT EXISTS "crm_BatchStageProgress_batchId_stage_material_kind_key" ON "crm_BatchStageProgress"("batchId", "stage", "material_kind");
CREATE UNIQUE INDEX IF NOT EXISTS "crm_Dispatches_dispatch_number_key" ON "crm_Dispatches"("dispatch_number");
CREATE UNIQUE INDEX IF NOT EXISTS "crm_OrderWorkflowRules_stage_key" ON "crm_OrderWorkflowRules"("stage");

CREATE INDEX IF NOT EXISTS "crm_OrderTasks_orderId_idx" ON "crm_OrderTasks"("orderId");
CREATE INDEX IF NOT EXISTS "crm_OrderTasks_batchId_idx" ON "crm_OrderTasks"("batchId");
CREATE INDEX IF NOT EXISTS "crm_OrderTasks_assigned_to_idx" ON "crm_OrderTasks"("assigned_to");
CREATE INDEX IF NOT EXISTS "crm_OrderTasks_department_idx" ON "crm_OrderTasks"("department");
CREATE INDEX IF NOT EXISTS "crm_OrderTasks_stage_idx" ON "crm_OrderTasks"("stage");
CREATE INDEX IF NOT EXISTS "crm_OrderTasks_status_idx" ON "crm_OrderTasks"("status");
CREATE INDEX IF NOT EXISTS "crm_OrderTasks_due_at_idx" ON "crm_OrderTasks"("due_at");
CREATE INDEX IF NOT EXISTS "crm_OrderTaskComments_taskId_idx" ON "crm_OrderTaskComments"("taskId");
CREATE INDEX IF NOT EXISTS "crm_OrderTaskHistory_taskId_idx" ON "crm_OrderTaskHistory"("taskId");
CREATE INDEX IF NOT EXISTS "crm_OrderWorkflowRules_department_idx" ON "crm_OrderWorkflowRules"("department");
CREATE INDEX IF NOT EXISTS "crm_OrderWorkflowRules_sort_order_idx" ON "crm_OrderWorkflowRules"("sort_order");

-- Foreign keys (guarded for idempotency)
DO $$ BEGIN
  ALTER TABLE "crm_Orders" ADD CONSTRAINT "crm_Orders_qa_released_by_fkey" FOREIGN KEY ("qa_released_by") REFERENCES "Users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "crm_OrderWorkflowRules" ADD CONSTRAINT "crm_OrderWorkflowRules_default_assignee_id_fkey" FOREIGN KEY ("default_assignee_id") REFERENCES "Users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "crm_OrderWorkflowRules" ADD CONSTRAINT "crm_OrderWorkflowRules_backup_assignee_id_fkey" FOREIGN KEY ("backup_assignee_id") REFERENCES "Users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "crm_OrderTasks" ADD CONSTRAINT "crm_OrderTasks_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "crm_Orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "crm_OrderTasks" ADD CONSTRAINT "crm_OrderTasks_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "crm_ManufacturingBatches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "crm_OrderTasks" ADD CONSTRAINT "crm_OrderTasks_assigned_to_fkey" FOREIGN KEY ("assigned_to") REFERENCES "Users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "crm_OrderTasks" ADD CONSTRAINT "crm_OrderTasks_backup_assignee_id_fkey" FOREIGN KEY ("backup_assignee_id") REFERENCES "Users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "crm_OrderTaskComments" ADD CONSTRAINT "crm_OrderTaskComments_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "crm_OrderTasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "crm_OrderTaskHistory" ADD CONSTRAINT "crm_OrderTaskHistory_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "crm_OrderTasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
