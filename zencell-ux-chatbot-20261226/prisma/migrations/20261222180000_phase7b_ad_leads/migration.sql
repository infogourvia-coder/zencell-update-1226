-- Phase 7B: Ad leads deduplication & order value tracking (additive only)

ALTER TABLE "crm_Enquiries"
  ADD COLUMN IF NOT EXISTS "external_lead_id" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "crm_Enquiries_external_lead_id_key"
  ON "crm_Enquiries"("external_lead_id");

ALTER TABLE "crm_Orders"
  ADD COLUMN IF NOT EXISTS "order_value" DECIMAL(18,2);
