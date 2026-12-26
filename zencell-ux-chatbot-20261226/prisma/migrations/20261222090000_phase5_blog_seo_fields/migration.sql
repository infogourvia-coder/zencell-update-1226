ALTER TABLE "web_BlogPosts"
  ADD COLUMN IF NOT EXISTS "seo_title_en" TEXT,
  ADD COLUMN IF NOT EXISTS "seo_title_hi" TEXT,
  ADD COLUMN IF NOT EXISTS "seo_desc_en" TEXT,
  ADD COLUMN IF NOT EXISTS "seo_desc_hi" TEXT;