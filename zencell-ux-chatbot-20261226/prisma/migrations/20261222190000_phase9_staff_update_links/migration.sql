-- Phase 9: Staff update links (no login; stores only token SHA-256 hash)

CREATE TABLE IF NOT EXISTS "crm_TaskUpdateLinks" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "taskId" UUID NOT NULL,
  "token_hash" TEXT NOT NULL,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "revoked_at" TIMESTAMP(3),
  "last_used_at" TIMESTAMP(3),
  "created_by" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "crm_TaskUpdateLinks_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "crm_TaskUpdateLinks_token_hash_key"
  ON "crm_TaskUpdateLinks"("token_hash");
CREATE INDEX IF NOT EXISTS "crm_TaskUpdateLinks_taskId_idx"
  ON "crm_TaskUpdateLinks"("taskId");
CREATE INDEX IF NOT EXISTS "crm_TaskUpdateLinks_expires_at_idx"
  ON "crm_TaskUpdateLinks"("expires_at");

DO $$ BEGIN
  ALTER TABLE "crm_TaskUpdateLinks"
    ADD CONSTRAINT "crm_TaskUpdateLinks_taskId_fkey"
    FOREIGN KEY ("taskId") REFERENCES "crm_OrderTasks"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
