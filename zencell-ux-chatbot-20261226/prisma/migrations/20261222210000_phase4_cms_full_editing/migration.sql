-- Phase 4: Full website editing in CMS (additive only)

ALTER TABLE "web_SiteSettings"
  ADD COLUMN IF NOT EXISTS "logo_url" TEXT,
  ADD COLUMN IF NOT EXISTS "topbar_tagline_en" TEXT,
  ADD COLUMN IF NOT EXISTS "topbar_tagline_hi" TEXT,
  ADD COLUMN IF NOT EXISTS "header_subtitle_en" TEXT,
  ADD COLUMN IF NOT EXISTS "header_subtitle_hi" TEXT,
  ADD COLUMN IF NOT EXISTS "footer_about_en" TEXT,
  ADD COLUMN IF NOT EXISTS "footer_about_hi" TEXT,
  ADD COLUMN IF NOT EXISTS "footer_note_en" TEXT,
  ADD COLUMN IF NOT EXISTS "footer_note_hi" TEXT,
  ADD COLUMN IF NOT EXISTS "business_hours_en" TEXT,
  ADD COLUMN IF NOT EXISTS "business_hours_hi" TEXT,
  ADD COLUMN IF NOT EXISTS "header_menu" JSONB,
  ADD COLUMN IF NOT EXISTS "footer_links" JSONB,
  ADD COLUMN IF NOT EXISTS "default_og_image" TEXT;

ALTER TABLE "web_Pages"
  ADD COLUMN IF NOT EXISTS "og_image" TEXT;
