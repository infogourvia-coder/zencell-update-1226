-- Phase 8: Click-to-Send WhatsApp queue & templates (wa.me only, NO Cloud API)

DO $$ BEGIN
  CREATE TYPE "crm_WaQueueStatus" AS ENUM ('QUEUED', 'OPENED', 'MARKED_SENT', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "crm_WhatsAppTemplates" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "department" "StaffDepartment",
  "event" TEXT NOT NULL,
  "locale" TEXT NOT NULL DEFAULT 'en',
  "body" TEXT NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedBy" UUID,
  CONSTRAINT "crm_WhatsAppTemplates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "crm_WhatsAppQueue" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "sender_user_id" UUID NOT NULL,
  "recipient_user_id" UUID,
  "recipient_name" TEXT NOT NULL,
  "recipient_phone" TEXT NOT NULL,
  "orderId" UUID,
  "taskId" UUID,
  "event" TEXT NOT NULL,
  "locale" TEXT NOT NULL DEFAULT 'en',
  "message_text" TEXT NOT NULL,
  "wa_url" TEXT NOT NULL,
  "status" "crm_WaQueueStatus" NOT NULL DEFAULT 'QUEUED',
  "queued_by" UUID,
  "queued_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "opened_by" UUID,
  "opened_at" TIMESTAMP(3),
  "marked_sent_by" UUID,
  "marked_sent_at" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "crm_WhatsAppQueue_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "crm_WhatsAppTemplates_event_locale_idx"
  ON "crm_WhatsAppTemplates"("event", "locale");
CREATE INDEX IF NOT EXISTS "crm_WhatsAppTemplates_department_idx"
  ON "crm_WhatsAppTemplates"("department");
CREATE INDEX IF NOT EXISTS "crm_WhatsAppQueue_sender_user_id_status_idx"
  ON "crm_WhatsAppQueue"("sender_user_id", "status");
CREATE INDEX IF NOT EXISTS "crm_WhatsAppQueue_orderId_idx"
  ON "crm_WhatsAppQueue"("orderId");
CREATE INDEX IF NOT EXISTS "crm_WhatsAppQueue_taskId_idx"
  ON "crm_WhatsAppQueue"("taskId");
CREATE INDEX IF NOT EXISTS "crm_WhatsAppQueue_createdAt_idx"
  ON "crm_WhatsAppQueue"("createdAt");
