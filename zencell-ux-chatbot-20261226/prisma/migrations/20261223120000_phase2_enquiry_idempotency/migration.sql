-- Phase 2: Server-side idempotency key for public enquiry submissions (additive only)

ALTER TABLE "crm_Enquiries"
  ADD COLUMN IF NOT EXISTS "idempotency_key" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "crm_Enquiries_idempotency_key_key"
  ON "crm_Enquiries"("idempotency_key");
