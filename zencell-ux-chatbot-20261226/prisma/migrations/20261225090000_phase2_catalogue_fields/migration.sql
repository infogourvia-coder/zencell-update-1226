-- Additive migration: SEO & Catalogue Upgrade Phase 2
-- Adds catalogue fields to crm_Products without touching existing rows or relations.

ALTER TABLE "crm_Products"
  ADD COLUMN IF NOT EXISTS "code" TEXT,
  ADD COLUMN IF NOT EXISTS "category_slug" TEXT,
  ADD COLUMN IF NOT EXISTS "packaging" TEXT,
  ADD COLUMN IF NOT EXISTS "veterinary" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "exportOnly" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "manufacturer" TEXT,
  ADD COLUMN IF NOT EXISTS "licenceRef" TEXT,
  ADD COLUMN IF NOT EXISTS "approvalDate" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "draftReason" TEXT,
  ADD COLUMN IF NOT EXISTS "duplicateOf" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "featuredRank" INTEGER,
  ADD COLUMN IF NOT EXISTS "image" TEXT,
  ADD COLUMN IF NOT EXISTS "seoTitle" TEXT,
  ADD COLUMN IF NOT EXISTS "seoDescription" TEXT,
  ADD COLUMN IF NOT EXISTS "remarks" TEXT,
  ADD COLUMN IF NOT EXISTS "normalizedComposition" TEXT,
  ADD COLUMN IF NOT EXISTS "verifiedAgainstApproval" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "manuallyEditedFields" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE UNIQUE INDEX IF NOT EXISTS "crm_Products_code_key" ON "crm_Products"("code");
CREATE INDEX IF NOT EXISTS "crm_Products_category_slug_idx" ON "crm_Products"("category_slug");
CREATE INDEX IF NOT EXISTS "crm_Products_featuredRank_idx" ON "crm_Products"("featuredRank");
CREATE INDEX IF NOT EXISTS "crm_Products_normalizedComposition_idx" ON "crm_Products"("normalizedComposition");
