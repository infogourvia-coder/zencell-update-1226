-- Additive migration for ZenCell Public Website Redesign Phase 4: Approval List by category.
-- Zero modifications to existing tables or data.

CREATE TABLE IF NOT EXISTS "web_Approvals" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "category" TEXT NOT NULL,
  "category_label" TEXT,
  "composition" TEXT NOT NULL,
  "strength" TEXT,
  "form" TEXT,
  "pack_size" TEXT,
  "approval_ref" TEXT,
  "approval_status" TEXT DEFAULT 'Approved',
  "notes" TEXT,
  "publish_status" "web_PublishStatus" NOT NULL DEFAULT 'DRAFT',
  "owner_verified" BOOLEAN NOT NULL DEFAULT false,
  "verified_by" UUID,
  "verified_at" TIMESTAMP(3),
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy" UUID,
  "updatedBy" UUID,
  CONSTRAINT "web_Approvals_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "web_Approvals_category_publish_status_owner_verified_idx"
  ON "web_Approvals" ("category", "publish_status", "owner_verified");
CREATE INDEX IF NOT EXISTS "web_Approvals_sort_order_idx"
  ON "web_Approvals" ("sort_order");
CREATE INDEX IF NOT EXISTS "web_Approvals_updatedAt_idx"
  ON "web_Approvals" ("updatedAt");
