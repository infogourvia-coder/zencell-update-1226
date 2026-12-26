-- Phase 15: Manufacturing 17-stage pipeline, dual task status (Execution + Approval),
-- WhatsApp automation delivery tracking, and Bulk Excel Product Approval upgrade.
-- STRICTLY ADDITIVE ONLY. No drops, no truncates, no destructive operations.
-- Review on staging with verified backup before applying to production.

-- 1) Extend crm_ManufacturingStage enum with full 17-stage MARG-like pharma workflow
ALTER TYPE "crm_ManufacturingStage" ADD VALUE IF NOT EXISTS 'PRODUCTION_PLANNING';
ALTER TYPE "crm_ManufacturingStage" ADD VALUE IF NOT EXISTS 'INCOMING_QC';
ALTER TYPE "crm_ManufacturingStage" ADD VALUE IF NOT EXISTS 'RM_STOCK_APPROVAL';
ALTER TYPE "crm_ManufacturingStage" ADD VALUE IF NOT EXISTS 'PM_STOCK_APPROVAL';
ALTER TYPE "crm_ManufacturingStage" ADD VALUE IF NOT EXISTS 'MATERIAL_ISSUE';
ALTER TYPE "crm_ManufacturingStage" ADD VALUE IF NOT EXISTS 'IN_PROCESS_QC';
ALTER TYPE "crm_ManufacturingStage" ADD VALUE IF NOT EXISTS 'FINISHED_PRODUCT_QC';
ALTER TYPE "crm_ManufacturingStage" ADD VALUE IF NOT EXISTS 'FINAL_DISPATCH_APPROVAL';

-- 2) Separate Execution Status and Approval Status enums for crm_OrderTasks
DO $$ BEGIN
  CREATE TYPE "crm_TaskExecutionStatus" AS ENUM ('ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'BLOCKED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "crm_TaskApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'ON_HOLD');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3) Extend WhatsApp queue statuses + delivery mode enum
ALTER TYPE "crm_WaQueueStatus" ADD VALUE IF NOT EXISTS 'PENDING';
ALTER TYPE "crm_WaQueueStatus" ADD VALUE IF NOT EXISTS 'SENT';
ALTER TYPE "crm_WaQueueStatus" ADD VALUE IF NOT EXISTS 'DELIVERED';
ALTER TYPE "crm_WaQueueStatus" ADD VALUE IF NOT EXISTS 'FAILED';

DO $$ BEGIN
  CREATE TYPE "crm_WaDeliveryMode" AS ENUM ('CLICK_TO_SEND', 'CLOUD_API');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 4) Additive columns on crm_OrderStageHistory
ALTER TABLE "crm_OrderStageHistory"
  ADD COLUMN IF NOT EXISTS "batchId" UUID,
  ADD COLUMN IF NOT EXISTS "taskId" UUID,
  ADD COLUMN IF NOT EXISTS "approval_status" "crm_TaskApprovalStatus";

CREATE INDEX IF NOT EXISTS "crm_OrderStageHistory_batchId_idx" ON "crm_OrderStageHistory"("batchId");
CREATE INDEX IF NOT EXISTS "crm_OrderStageHistory_taskId_idx" ON "crm_OrderStageHistory"("taskId");

-- 5) Additive columns on crm_OrderTasks (dual execution + approval dimensions + idempotency)
ALTER TABLE "crm_OrderTasks"
  ADD COLUMN IF NOT EXISTS "task_code" TEXT,
  ADD COLUMN IF NOT EXISTS "order_number_snapshot" TEXT,
  ADD COLUMN IF NOT EXISTS "batch_number_snapshot" TEXT,
  ADD COLUMN IF NOT EXISTS "instructions" TEXT,
  ADD COLUMN IF NOT EXISTS "execution_status" "crm_TaskExecutionStatus" NOT NULL DEFAULT 'ASSIGNED',
  ADD COLUMN IF NOT EXISTS "approval_status" "crm_TaskApprovalStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS "approver_id" UUID,
  ADD COLUMN IF NOT EXISTS "approved_by" UUID,
  ADD COLUMN IF NOT EXISTS "approved_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "approval_remarks" TEXT,
  ADD COLUMN IF NOT EXISTS "rejection_reason" TEXT,
  ADD COLUMN IF NOT EXISTS "hold_reason" TEXT,
  ADD COLUMN IF NOT EXISTS "completion_notes" TEXT,
  ADD COLUMN IF NOT EXISTS "evidence_notes" TEXT,
  ADD COLUMN IF NOT EXISTS "rework_of_task_id" UUID,
  ADD COLUMN IF NOT EXISTS "idempotency_key" TEXT;

-- Backfill dual statuses cleanly from legacy single status column (non-destructive)
UPDATE "crm_OrderTasks"
SET
  "execution_status" = CASE "status"
    WHEN 'ACCEPTED' THEN 'ACCEPTED'::"crm_TaskExecutionStatus"
    WHEN 'IN_PROGRESS' THEN 'IN_PROGRESS'::"crm_TaskExecutionStatus"
    WHEN 'BLOCKED' THEN 'BLOCKED'::"crm_TaskExecutionStatus"
    WHEN 'DONE' THEN 'COMPLETED'::"crm_TaskExecutionStatus"
    ELSE 'ASSIGNED'::"crm_TaskExecutionStatus"
  END,
  "approval_status" = CASE "status"
    WHEN 'DONE' THEN 'APPROVED'::"crm_TaskApprovalStatus"
    WHEN 'BLOCKED' THEN 'ON_HOLD'::"crm_TaskApprovalStatus"
    ELSE 'PENDING'::"crm_TaskApprovalStatus"
  END
WHERE "task_code" IS NULL;

-- Assign readable task_code to legacy rows that don't have one yet
UPDATE "crm_OrderTasks"
SET "task_code" = 'TSK-' || UPPER(SUBSTRING(REPLACE("id"::text, '-', '') FROM 1 FOR 8))
WHERE "task_code" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "crm_OrderTasks_task_code_key" ON "crm_OrderTasks"("task_code");
CREATE UNIQUE INDEX IF NOT EXISTS "crm_OrderTasks_idempotency_key_key" ON "crm_OrderTasks"("idempotency_key");
CREATE INDEX IF NOT EXISTS "crm_OrderTasks_approver_id_idx" ON "crm_OrderTasks"("approver_id");
CREATE INDEX IF NOT EXISTS "crm_OrderTasks_execution_status_idx" ON "crm_OrderTasks"("execution_status");
CREATE INDEX IF NOT EXISTS "crm_OrderTasks_approval_status_idx" ON "crm_OrderTasks"("approval_status");
CREATE INDEX IF NOT EXISTS "crm_OrderTasks_rework_of_task_id_idx" ON "crm_OrderTasks"("rework_of_task_id");

-- 6) Additive columns on crm_OrderTaskHistory
ALTER TABLE "crm_OrderTaskHistory"
  ADD COLUMN IF NOT EXISTS "from_execution_status" "crm_TaskExecutionStatus",
  ADD COLUMN IF NOT EXISTS "to_execution_status" "crm_TaskExecutionStatus",
  ADD COLUMN IF NOT EXISTS "from_approval_status" "crm_TaskApprovalStatus",
  ADD COLUMN IF NOT EXISTS "to_approval_status" "crm_TaskApprovalStatus";

-- 7) Additive columns on crm_WhatsAppQueue (delivery tracking, retries, idempotency)
ALTER TABLE "crm_WhatsAppQueue"
  ADD COLUMN IF NOT EXISTS "idempotency_key" TEXT,
  ADD COLUMN IF NOT EXISTS "delivery_mode" "crm_WaDeliveryMode" NOT NULL DEFAULT 'CLICK_TO_SEND',
  ADD COLUMN IF NOT EXISTS "order_number" TEXT,
  ADD COLUMN IF NOT EXISTS "task_code" TEXT,
  ADD COLUMN IF NOT EXISTS "attempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "max_attempts" INTEGER NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS "last_error" TEXT,
  ADD COLUMN IF NOT EXISTS "provider_message_id" TEXT,
  ADD COLUMN IF NOT EXISTS "provider_status" TEXT,
  ADD COLUMN IF NOT EXISTS "next_retry_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "failed_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "delivered_at" TIMESTAMP(3);

CREATE UNIQUE INDEX IF NOT EXISTS "crm_WhatsAppQueue_idempotency_key_key" ON "crm_WhatsAppQueue"("idempotency_key");
CREATE INDEX IF NOT EXISTS "crm_WhatsAppQueue_status_idx" ON "crm_WhatsAppQueue"("status");

-- 8) Additive columns on web_Approvals (bulk Excel product approval workflow)
ALTER TABLE "web_Approvals"
  ADD COLUMN IF NOT EXISTS "product_code" TEXT,
  ADD COLUMN IF NOT EXISTS "product_name" TEXT,
  ADD COLUMN IF NOT EXISTS "brand_name" TEXT,
  ADD COLUMN IF NOT EXISTS "generic_name" TEXT,
  ADD COLUMN IF NOT EXISTS "manufacturer" TEXT,
  ADD COLUMN IF NOT EXISTS "mfg_licence_ref" TEXT,
  ADD COLUMN IF NOT EXISTS "approval_date" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "validity_date" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "hold_reason" TEXT,
  ADD COLUMN IF NOT EXISTS "rejection_reason" TEXT,
  ADD COLUMN IF NOT EXISTS "approved_by" UUID,
  ADD COLUMN IF NOT EXISTS "approved_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "import_log_id" UUID;

CREATE INDEX IF NOT EXISTS "web_Approvals_product_code_idx" ON "web_Approvals"("product_code");
CREATE INDEX IF NOT EXISTS "web_Approvals_approval_ref_idx" ON "web_Approvals"("approval_ref");
CREATE INDEX IF NOT EXISTS "web_Approvals_approval_status_idx" ON "web_Approvals"("approval_status");
CREATE INDEX IF NOT EXISTS "web_Approvals_is_active_idx" ON "web_Approvals"("is_active");

-- 9) New table: web_ApprovalImportLogs (Excel bulk import audit history)
CREATE TABLE IF NOT EXISTS "web_ApprovalImportLogs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "filename" TEXT NOT NULL,
  "uploaded_by" UUID,
  "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "total_rows" INTEGER NOT NULL DEFAULT 0,
  "valid_rows" INTEGER NOT NULL DEFAULT 0,
  "duplicate_rows" INTEGER NOT NULL DEFAULT 0,
  "invalid_rows" INTEGER NOT NULL DEFAULT 0,
  "imported_rows" INTEGER NOT NULL DEFAULT 0,
  "failed_rows" INTEGER NOT NULL DEFAULT 0,
  "approved_rows" INTEGER NOT NULL DEFAULT 0,
  "rejected_rows" INTEGER NOT NULL DEFAULT 0,
  "error_details" JSONB,
  "status" TEXT NOT NULL DEFAULT 'COMPLETED',
  CONSTRAINT "web_ApprovalImportLogs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "web_ApprovalImportLogs_uploaded_by_idx" ON "web_ApprovalImportLogs"("uploaded_by");
CREATE INDEX IF NOT EXISTS "web_ApprovalImportLogs_uploaded_at_idx" ON "web_ApprovalImportLogs"("uploaded_at");
