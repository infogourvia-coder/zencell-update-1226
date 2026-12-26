-- Phase 7A: Gmail Purchase Order Review Queue (additive only)

DO $$ BEGIN
  CREATE TYPE "crm_PoReviewStatus" AS ENUM ('PENDING_REVIEW', 'ORDER_CREATED', 'REJECTED', 'DUPLICATE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "crm_IncomingPurchaseOrders" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "gmail_message_id" TEXT NOT NULL,
  "gmail_thread_id" TEXT,
  "subject" TEXT,
  "from_email" TEXT,
  "from_name" TEXT,
  "received_at" TIMESTAMP(3),
  "body_text" TEXT,
  "po_number" TEXT,
  "customer_name" TEXT,
  "status" "crm_PoReviewStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
  "orderId" UUID,
  "attachments" JSONB,
  "review_notes" TEXT,
  "reviewed_by" UUID,
  "reviewed_at" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "crm_IncomingPurchaseOrders_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "crm_IncomingPurchaseOrders_gmail_message_id_key"
  ON "crm_IncomingPurchaseOrders"("gmail_message_id");
CREATE INDEX IF NOT EXISTS "crm_IncomingPurchaseOrders_status_idx"
  ON "crm_IncomingPurchaseOrders"("status");
CREATE INDEX IF NOT EXISTS "crm_IncomingPurchaseOrders_po_number_idx"
  ON "crm_IncomingPurchaseOrders"("po_number");
CREATE INDEX IF NOT EXISTS "crm_IncomingPurchaseOrders_customer_name_idx"
  ON "crm_IncomingPurchaseOrders"("customer_name");
CREATE INDEX IF NOT EXISTS "crm_IncomingPurchaseOrders_received_at_idx"
  ON "crm_IncomingPurchaseOrders"("received_at");

DO $$ BEGIN
  ALTER TABLE "crm_IncomingPurchaseOrders"
    ADD CONSTRAINT "crm_IncomingPurchaseOrders_orderId_fkey"
    FOREIGN KEY ("orderId") REFERENCES "crm_Orders"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
