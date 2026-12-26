-- Phase 6: Staff directory and departments (additive only)

DO $$ BEGIN
  CREATE TYPE "StaffDepartment" AS ENUM (
    'RM',
    'PM',
    'PRODUCTION',
    'QC',
    'QA',
    'DISPATCH',
    'SALES',
    'ACCOUNTS'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "Users"
  ADD COLUMN IF NOT EXISTS "whatsapp_number" TEXT,
  ADD COLUMN IF NOT EXISTS "department" "StaffDepartment",
  ADD COLUMN IF NOT EXISTS "designation" TEXT,
  ADD COLUMN IF NOT EXISTS "reports_to" UUID,
  ADD COLUMN IF NOT EXISTS "active" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "whatsapp_consent" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "whatsapp_consent_at" TIMESTAMP(3);

-- Backfill active flag from existing userStatus where inactive/pending
UPDATE "Users"
SET "active" = false
WHERE "userStatus" = 'INACTIVE' AND "active" = true;

CREATE UNIQUE INDEX IF NOT EXISTS "Users_whatsapp_number_key"
  ON "Users"("whatsapp_number");

CREATE INDEX IF NOT EXISTS "Users_department_idx"
  ON "Users"("department");

CREATE INDEX IF NOT EXISTS "Users_reports_to_idx"
  ON "Users"("reports_to");

CREATE INDEX IF NOT EXISTS "Users_active_idx"
  ON "Users"("active");

DO $$ BEGIN
  ALTER TABLE "Users"
    ADD CONSTRAINT "Users_reports_to_fkey"
    FOREIGN KEY ("reports_to") REFERENCES "Users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
