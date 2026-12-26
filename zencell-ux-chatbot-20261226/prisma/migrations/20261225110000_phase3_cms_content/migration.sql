-- Additive migration: Phase 3 CMS category/state text & confirmed company fields
ALTER TABLE "web_SiteSettings"
  ADD COLUMN IF NOT EXISTS "category_content" JSONB,
  ADD COLUMN IF NOT EXISTS "state_content" JSONB,
  ADD COLUMN IF NOT EXISTS "confirmed_fields" JSONB;
