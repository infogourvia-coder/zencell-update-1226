-- Phase 4: CRM Pipeline, Quotations, Revisions, History & One-Time Unique Conversion Links (additive only)

DO $$ BEGIN
  CREATE TYPE "crm_QuotationStatus" AS ENUM ('DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Additive follow-up / pipeline / unique source link columns on existing tables
ALTER TABLE "crm_Enquiries"
  ADD COLUMN IF NOT EXISTS "follow_up_date" TIMESTAMP(3);

ALTER TABLE "crm_Leads"
  ADD COLUMN IF NOT EXISTS "source_enquiry_id" UUID,
  ADD COLUMN IF NOT EXISTS "follow_up_date" TIMESTAMP(3);

CREATE UNIQUE INDEX IF NOT EXISTS "crm_Leads_source_enquiry_id_key"
  ON "crm_Leads"("source_enquiry_id");

ALTER TABLE "crm_Opportunities"
  ADD COLUMN IF NOT EXISTS "source_lead_id" UUID,
  ADD COLUMN IF NOT EXISTS "pipeline_stage" TEXT,
  ADD COLUMN IF NOT EXISTS "loss_reason" TEXT,
  ADD COLUMN IF NOT EXISTS "follow_up_date" TIMESTAMP(3);

CREATE UNIQUE INDEX IF NOT EXISTS "crm_Opportunities_source_lead_id_key"
  ON "crm_Opportunities"("source_lead_id");

ALTER TABLE "crm_Orders"
  ADD COLUMN IF NOT EXISTS "source_quotation_id" UUID;

CREATE UNIQUE INDEX IF NOT EXISTS "crm_Orders_source_quotation_id_key"
  ON "crm_Orders"("source_quotation_id");

-- Add unique index on crm_Orders.source_enquiry_id ONLY if no existing duplicates exist
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT "source_enquiry_id"
    FROM "crm_Orders"
    WHERE "source_enquiry_id" IS NOT NULL
    GROUP BY "source_enquiry_id"
    HAVING COUNT(*) > 1
  ) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS "crm_Orders_source_enquiry_id_key"
      ON "crm_Orders"("source_enquiry_id");
  END IF;
END $$;

-- Quotation header
CREATE TABLE IF NOT EXISTS "crm_Quotations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "quotation_number" TEXT NOT NULL,
  "revision_number" INTEGER NOT NULL DEFAULT 1,
  "parent_quotation_id" UUID,
  "status" "crm_QuotationStatus" NOT NULL DEFAULT 'DRAFT',
  "source_opportunity_id" UUID,
  "accountId" UUID,
  "contactId" UUID,
  "assigned_to" UUID,
  "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
  "valid_until" TIMESTAMP(3),
  "follow_up_date" TIMESTAMP(3),
  "subtotal" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "tax_total" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "discount_total" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "grand_total" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "terms" TEXT,
  "notes" TEXT,
  "status_reason" TEXT,
  "sent_at" TIMESTAMP(3),
  "accepted_at" TIMESTAMP(3),
  "rejected_at" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy" UUID,
  "updatedBy" UUID,
  CONSTRAINT "crm_Quotations_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "crm_Quotations_quotation_number_key"
  ON "crm_Quotations"("quotation_number");
CREATE UNIQUE INDEX IF NOT EXISTS "crm_Quotations_source_opportunity_id_key"
  ON "crm_Quotations"("source_opportunity_id");
CREATE INDEX IF NOT EXISTS "crm_Quotations_status_idx" ON "crm_Quotations"("status");
CREATE INDEX IF NOT EXISTS "crm_Quotations_accountId_idx" ON "crm_Quotations"("accountId");
CREATE INDEX IF NOT EXISTS "crm_Quotations_assigned_to_idx" ON "crm_Quotations"("assigned_to");
CREATE INDEX IF NOT EXISTS "crm_Quotations_follow_up_date_idx" ON "crm_Quotations"("follow_up_date");

CREATE TABLE IF NOT EXISTS "crm_QuotationLines" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "quotationId" UUID NOT NULL,
  "productId" UUID,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "description" TEXT NOT NULL,
  "quantity" DECIMAL(18,3) NOT NULL,
  "unit" TEXT,
  "unit_price" DECIMAL(18,2) NOT NULL,
  "discount_pct" DECIMAL(5,2) NOT NULL DEFAULT 0,
  "tax_pct" DECIMAL(5,2) NOT NULL DEFAULT 0,
  "line_subtotal" DECIMAL(18,2) NOT NULL,
  "line_tax" DECIMAL(18,2) NOT NULL,
  "line_total" DECIMAL(18,2) NOT NULL,
  CONSTRAINT "crm_QuotationLines_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "crm_QuotationLines_quotationId_idx" ON "crm_QuotationLines"("quotationId");
CREATE INDEX IF NOT EXISTS "crm_QuotationLines_productId_idx" ON "crm_QuotationLines"("productId");

CREATE TABLE IF NOT EXISTS "crm_QuotationRevisions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "quotationId" UUID NOT NULL,
  "revision_number" INTEGER NOT NULL,
  "snapshot" JSONB NOT NULL,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy" UUID,
  CONSTRAINT "crm_QuotationRevisions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "crm_QuotationRevisions_quotationId_revision_number_key"
  ON "crm_QuotationRevisions"("quotationId", "revision_number");

CREATE TABLE IF NOT EXISTS "crm_PipelineHistory" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "entity_type" TEXT NOT NULL,
  "entity_id" UUID NOT NULL,
  "quotationId" UUID,
  "from_stage" TEXT,
  "to_stage" TEXT NOT NULL,
  "reason" TEXT,
  "changed_by" UUID,
  "changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "crm_PipelineHistory_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "crm_PipelineHistory_entity_type_entity_id_idx"
  ON "crm_PipelineHistory"("entity_type", "entity_id");
CREATE INDEX IF NOT EXISTS "crm_PipelineHistory_changed_at_idx"
  ON "crm_PipelineHistory"("changed_at");

DO $$ BEGIN
  ALTER TABLE "crm_Quotations"
    ADD CONSTRAINT "crm_Quotations_source_opportunity_id_fkey"
    FOREIGN KEY ("source_opportunity_id") REFERENCES "crm_Opportunities"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "crm_Quotations"
    ADD CONSTRAINT "crm_Quotations_accountId_fkey"
    FOREIGN KEY ("accountId") REFERENCES "crm_Accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "crm_Quotations"
    ADD CONSTRAINT "crm_Quotations_contactId_fkey"
    FOREIGN KEY ("contactId") REFERENCES "crm_Contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "crm_Quotations"
    ADD CONSTRAINT "crm_Quotations_assigned_to_fkey"
    FOREIGN KEY ("assigned_to") REFERENCES "Users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "crm_QuotationLines"
    ADD CONSTRAINT "crm_QuotationLines_quotationId_fkey"
    FOREIGN KEY ("quotationId") REFERENCES "crm_Quotations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "crm_QuotationLines"
    ADD CONSTRAINT "crm_QuotationLines_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "crm_Products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "crm_QuotationRevisions"
    ADD CONSTRAINT "crm_QuotationRevisions_quotationId_fkey"
    FOREIGN KEY ("quotationId") REFERENCES "crm_Quotations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "crm_PipelineHistory"
    ADD CONSTRAINT "crm_PipelineHistory_quotationId_fkey"
    FOREIGN KEY ("quotationId") REFERENCES "crm_Quotations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "crm_Orders"
    ADD CONSTRAINT "crm_Orders_source_quotation_id_fkey"
    FOREIGN KEY ("source_quotation_id") REFERENCES "crm_Quotations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
