-- Phase 5: Website CMS (additive only)

-- Extend crm_Products with website fields
ALTER TABLE "crm_Products"
  ADD COLUMN IF NOT EXISTS "slug" TEXT,
  ADD COLUMN IF NOT EXISTS "show_on_website" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "website_images" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "brochure_key" TEXT,
  ADD COLUMN IF NOT EXISTS "short_description" TEXT,
  ADD COLUMN IF NOT EXISTS "website_order" INTEGER NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS "crm_Products_slug_key" ON "crm_Products"("slug");

-- Publish status enum
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'web_PublishStatus') THEN
    CREATE TYPE "web_PublishStatus" AS ENUM ('DRAFT', 'PUBLISHED');
  END IF;
END $$;

-- Site settings (singleton by unique key)
CREATE TABLE IF NOT EXISTS "web_SiteSettings" (
  "id" UUID NOT NULL,
  "key" TEXT NOT NULL DEFAULT 'main',
  "brand_name" TEXT,
  "phone" TEXT,
  "whatsapp" TEXT,
  "email" TEXT,
  "address" TEXT,
  "gstin" TEXT,
  "drug_license_no" TEXT,
  "fssai_no" TEXT,
  "gtm_id" TEXT,
  "ga4_id" TEXT,
  "google_ads_id" TEXT,
  "meta_pixel_id" TEXT,
  "turnstile_site_key" TEXT,
  "catalogue_url" TEXT,
  "contact_cta_label" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedBy" UUID,
  CONSTRAINT "web_SiteSettings_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "web_SiteSettings_key_key" ON "web_SiteSettings"("key");
CREATE INDEX IF NOT EXISTS "web_SiteSettings_key_idx" ON "web_SiteSettings"("key");

-- Pages
CREATE TABLE IF NOT EXISTS "web_Pages" (
  "id" UUID NOT NULL,
  "slug" TEXT NOT NULL,
  "title_en" TEXT,
  "title_hi" TEXT,
  "seo_title_en" TEXT,
  "seo_title_hi" TEXT,
  "seo_desc_en" TEXT,
  "seo_desc_hi" TEXT,
  "status" "web_PublishStatus" NOT NULL DEFAULT 'DRAFT',
  "published_at" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy" UUID,
  "updatedBy" UUID,
  CONSTRAINT "web_Pages_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "web_Pages_slug_key" ON "web_Pages"("slug");
CREATE INDEX IF NOT EXISTS "web_Pages_slug_idx" ON "web_Pages"("slug");
CREATE INDEX IF NOT EXISTS "web_Pages_status_idx" ON "web_Pages"("status");
CREATE INDEX IF NOT EXISTS "web_Pages_published_at_idx" ON "web_Pages"("published_at");

-- Page sections
CREATE TABLE IF NOT EXISTS "web_PageSections" (
  "id" UUID NOT NULL,
  "page_id" UUID NOT NULL,
  "type" TEXT NOT NULL,
  "order" INTEGER NOT NULL DEFAULT 0,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "content" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "web_PageSections_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "web_PageSections_page_id_idx" ON "web_PageSections"("page_id");
CREATE INDEX IF NOT EXISTS "web_PageSections_order_idx" ON "web_PageSections"("order");
CREATE INDEX IF NOT EXISTS "web_PageSections_enabled_idx" ON "web_PageSections"("enabled");
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'web_PageSections_page_id_fkey') THEN
    ALTER TABLE "web_PageSections" ADD CONSTRAINT "web_PageSections_page_id_fkey"
      FOREIGN KEY ("page_id") REFERENCES "web_Pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- Landing pages
CREATE TABLE IF NOT EXISTS "web_LandingPages" (
  "id" UUID NOT NULL,
  "slug" TEXT NOT NULL,
  "title_en" TEXT,
  "title_hi" TEXT,
  "seo_title_en" TEXT,
  "seo_title_hi" TEXT,
  "seo_desc_en" TEXT,
  "seo_desc_hi" TEXT,
  "template" TEXT,
  "content" JSONB,
  "status" "web_PublishStatus" NOT NULL DEFAULT 'DRAFT',
  "published_at" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "web_LandingPages_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "web_LandingPages_slug_key" ON "web_LandingPages"("slug");
CREATE INDEX IF NOT EXISTS "web_LandingPages_slug_idx" ON "web_LandingPages"("slug");
CREATE INDEX IF NOT EXISTS "web_LandingPages_status_idx" ON "web_LandingPages"("status");
CREATE INDEX IF NOT EXISTS "web_LandingPages_published_at_idx" ON "web_LandingPages"("published_at");

-- Blog posts
CREATE TABLE IF NOT EXISTS "web_BlogPosts" (
  "id" UUID NOT NULL,
  "slug" TEXT NOT NULL,
  "title_en" TEXT,
  "title_hi" TEXT,
  "excerpt_en" TEXT,
  "excerpt_hi" TEXT,
  "body_en" TEXT,
  "body_hi" TEXT,
  "cover_image_key" TEXT,
  "status" "web_PublishStatus" NOT NULL DEFAULT 'DRAFT',
  "published_at" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "web_BlogPosts_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "web_BlogPosts_slug_key" ON "web_BlogPosts"("slug");
CREATE INDEX IF NOT EXISTS "web_BlogPosts_slug_idx" ON "web_BlogPosts"("slug");
CREATE INDEX IF NOT EXISTS "web_BlogPosts_status_idx" ON "web_BlogPosts"("status");
CREATE INDEX IF NOT EXISTS "web_BlogPosts_published_at_idx" ON "web_BlogPosts"("published_at");

-- FAQs
CREATE TABLE IF NOT EXISTS "web_Faqs" (
  "id" UUID NOT NULL,
  "page_slug" TEXT,
  "question_en" TEXT,
  "question_hi" TEXT,
  "answer_en" TEXT,
  "answer_hi" TEXT,
  "order" INTEGER NOT NULL DEFAULT 0,
  "is_published" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "web_Faqs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "web_Faqs_page_slug_idx" ON "web_Faqs"("page_slug");
CREATE INDEX IF NOT EXISTS "web_Faqs_is_published_idx" ON "web_Faqs"("is_published");
CREATE INDEX IF NOT EXISTS "web_Faqs_order_idx" ON "web_Faqs"("order");

-- Media
CREATE TABLE IF NOT EXISTS "web_Media" (
  "id" UUID NOT NULL,
  "key" TEXT NOT NULL,
  "url" TEXT,
  "file_name" TEXT,
  "mime_type" TEXT,
  "size" INTEGER,
  "alt_en" TEXT,
  "alt_hi" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "uploadedBy" UUID,
  CONSTRAINT "web_Media_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "web_Media_key_key" ON "web_Media"("key");
CREATE INDEX IF NOT EXISTS "web_Media_key_idx" ON "web_Media"("key");

-- Page versions / snapshots
CREATE TABLE IF NOT EXISTS "web_PageVersions" (
  "id" UUID NOT NULL,
  "page_id" UUID,
  "landing_page_id" UUID,
  "snapshot" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy" UUID,
  "note" TEXT,
  CONSTRAINT "web_PageVersions_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "web_PageVersions_page_id_idx" ON "web_PageVersions"("page_id");
CREATE INDEX IF NOT EXISTS "web_PageVersions_landing_page_id_idx" ON "web_PageVersions"("landing_page_id");
CREATE INDEX IF NOT EXISTS "web_PageVersions_createdAt_idx" ON "web_PageVersions"("createdAt");
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'web_PageVersions_page_id_fkey') THEN
    ALTER TABLE "web_PageVersions" ADD CONSTRAINT "web_PageVersions_page_id_fkey"
      FOREIGN KEY ("page_id") REFERENCES "web_Pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'web_PageVersions_landing_page_id_fkey') THEN
    ALTER TABLE "web_PageVersions" ADD CONSTRAINT "web_PageVersions_landing_page_id_fkey"
      FOREIGN KEY ("landing_page_id") REFERENCES "web_LandingPages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;