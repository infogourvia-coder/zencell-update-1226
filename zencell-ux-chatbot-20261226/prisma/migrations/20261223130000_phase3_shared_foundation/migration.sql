-- Phase 3: Shared foundation — configurable dropdowns/stages & concurrency-safe number series (additive only)

DO $$ BEGIN
  CREATE TYPE "erp_NumberSeriesKey" AS ENUM (
    'QUOTATION',
    'SALES_ORDER',
    'PURCHASE_ORDER',
    'GRN',
    'BATCH',
    'DISPATCH',
    'PRODUCTION_PLAN',
    'PRODUCTION_ORDER',
    'REQUISITION',
    'PACKING_BATCH',
    'DEVIATION',
    'CAPA',
    'INSPECTION'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "crm_NumberSeries" (
  "key" "erp_NumberSeriesKey" NOT NULL,
  "prefix" TEXT NOT NULL,
  "resetPolicy" TEXT NOT NULL DEFAULT 'YEARLY',
  "currentYear" INTEGER,
  "lastNumber" INTEGER NOT NULL DEFAULT 0,
  "padding" INTEGER NOT NULL DEFAULT 4,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedBy" UUID,
  CONSTRAINT "crm_NumberSeries_pkey" PRIMARY KEY ("key")
);

CREATE TABLE IF NOT EXISTS "crm_ConfigOptions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "category" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "description" TEXT,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "color" TEXT,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "isSystem" BOOLEAN NOT NULL DEFAULT false,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy" UUID,
  "updatedBy" UUID,
  CONSTRAINT "crm_ConfigOptions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "crm_ConfigOptions_category_code_key"
  ON "crm_ConfigOptions"("category", "code");

CREATE INDEX IF NOT EXISTS "crm_ConfigOptions_category_isActive_sortOrder_idx"
  ON "crm_ConfigOptions"("category", "isActive", "sortOrder");

-- Seed configuration prefixes only (no business/demo records)
INSERT INTO "crm_NumberSeries" ("key", "prefix", "resetPolicy", "padding", "isActive", "updatedAt")
VALUES
  ('QUOTATION', 'QT', 'YEARLY', 4, true, NOW()),
  ('SALES_ORDER', 'SO', 'YEARLY', 4, true, NOW()),
  ('PURCHASE_ORDER', 'PO', 'YEARLY', 4, true, NOW()),
  ('GRN', 'GRN', 'YEARLY', 4, true, NOW()),
  ('BATCH', 'BTH', 'YEARLY', 4, true, NOW()),
  ('DISPATCH', 'DSP', 'YEARLY', 4, true, NOW()),
  ('PRODUCTION_PLAN', 'PP', 'YEARLY', 4, true, NOW()),
  ('PRODUCTION_ORDER', 'PRO', 'YEARLY', 4, true, NOW()),
  ('REQUISITION', 'MR', 'YEARLY', 4, true, NOW()),
  ('PACKING_BATCH', 'PKB', 'YEARLY', 4, true, NOW()),
  ('DEVIATION', 'DEV', 'YEARLY', 4, true, NOW()),
  ('CAPA', 'CAPA', 'YEARLY', 4, true, NOW()),
  ('INSPECTION', 'INS', 'YEARLY', 4, true, NOW())
ON CONFLICT ("key") DO NOTHING;
