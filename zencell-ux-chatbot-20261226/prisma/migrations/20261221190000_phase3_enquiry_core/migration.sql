-- Phase 3: Enquiry core (additive only)

DO $$ BEGIN
  CREATE TYPE "crm_EnquiryType" AS ENUM ('PCD_FRANCHISE', 'BRAND_OWNER', 'EXPORT');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "crm_EnquirySource" AS ENUM ('WEBSITE', 'GOOGLE_ADS', 'META_ADS', 'ORGANIC', 'WHATSAPP', 'PHONE', 'INDIAMART', 'EXHIBITION', 'REFERRAL', 'OTHER');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "crm_TerritoryStatus" AS ENUM ('AVAILABLE', 'RESERVED', 'ALLOTTED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "crm_Enquiries" (
  "id" UUID NOT NULL,
  "__v" INTEGER NOT NULL DEFAULT 0,
  "ref_id" TEXT NOT NULL,
  "tracking_token" TEXT NOT NULL,
  "type" "crm_EnquiryType" NOT NULL,
  "source" "crm_EnquirySource" NOT NULL DEFAULT 'WEBSITE',
  "stage" TEXT NOT NULL,
  "customer_visible_status" TEXT NOT NULL DEFAULT 'RECEIVED',
  "customer_visible_message" TEXT,
  "status" TEXT NOT NULL DEFAULT 'NEW',
  "name" TEXT NOT NULL,
  "firm_name" TEXT,
  "company" TEXT,
  "mobile" TEXT,
  "email" TEXT,
  "state" TEXT,
  "district" TEXT,
  "pincode" TEXT,
  "country" TEXT,
  "territory_wanted" TEXT,
  "current_business" TEXT,
  "years_experience" TEXT,
  "drug_license_no" TEXT,
  "gstin" TEXT,
  "product_category" TEXT,
  "products_interest" TEXT,
  "expected_monthly_qty" TEXT,
  "packaging_needs" TEXT,
  "own_brand" BOOLEAN,
  "samples_needed" BOOLEAN,
  "timeline" TEXT,
  "quantity" TEXT,
  "preferred_incoterms" TEXT,
  "preferred_port" TEXT,
  "registration_dossier" BOOLEAN,
  "importer_licence" BOOLEAN,
  "message" TEXT,
  "utm_source" TEXT,
  "utm_medium" TEXT,
  "utm_campaign" TEXT,
  "utm_term" TEXT,
  "utm_content" TEXT,
  "gclid" TEXT,
  "fbclid" TEXT,
  "landing_page" TEXT,
  "referrer" TEXT,
  "user_agent" TEXT,
  "assigned_to" UUID,
  "lead_id" UUID,
  "opportunity_id" UUID,
  "account_id" UUID,
  "contact_id" UUID,
  "createdBy" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3),
  CONSTRAINT "crm_Enquiries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "crm_EnquiryNotes" (
  "id" UUID NOT NULL,
  "enquiry_id" UUID NOT NULL,
  "author_id" UUID,
  "author_name" TEXT,
  "body" TEXT NOT NULL,
  "is_internal" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "crm_EnquiryNotes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "crm_EnquiryAttachments" (
  "id" UUID NOT NULL,
  "enquiry_id" UUID NOT NULL,
  "file_name" TEXT NOT NULL,
  "file_key" TEXT NOT NULL,
  "mime_type" TEXT NOT NULL,
  "size" INTEGER NOT NULL,
  "uploaded_by" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "crm_EnquiryAttachments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "crm_Territories" (
  "id" UUID NOT NULL,
  "__v" INTEGER NOT NULL DEFAULT 0,
  "state" TEXT NOT NULL,
  "district" TEXT,
  "status" "crm_TerritoryStatus" NOT NULL DEFAULT 'AVAILABLE',
  "partner_name" TEXT,
  "notes" TEXT,
  "assigned_user_id" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3),
  CONSTRAINT "crm_Territories_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "crm_EnquiryStages" (
  "id" UUID NOT NULL,
  "type" "crm_EnquiryType" NOT NULL,
  "name" TEXT NOT NULL,
  "order" INTEGER NOT NULL DEFAULT 0,
  "is_default" BOOLEAN NOT NULL DEFAULT false,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3),
  CONSTRAINT "crm_EnquiryStages_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "crm_EnquiryAssignmentRules" (
  "id" UUID NOT NULL,
  "type" "crm_EnquiryType",
  "state" TEXT,
  "assignee_id" UUID NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "priority" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3),
  CONSTRAINT "crm_EnquiryAssignmentRules_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "crm_Enquiries_ref_id_key" ON "crm_Enquiries"("ref_id");
CREATE UNIQUE INDEX IF NOT EXISTS "crm_Enquiries_tracking_token_key" ON "crm_Enquiries"("tracking_token");
CREATE INDEX IF NOT EXISTS "crm_Enquiries_type_idx" ON "crm_Enquiries"("type");
CREATE INDEX IF NOT EXISTS "crm_Enquiries_source_idx" ON "crm_Enquiries"("source");
CREATE INDEX IF NOT EXISTS "crm_Enquiries_stage_idx" ON "crm_Enquiries"("stage");
CREATE INDEX IF NOT EXISTS "crm_Enquiries_assigned_to_idx" ON "crm_Enquiries"("assigned_to");
CREATE INDEX IF NOT EXISTS "crm_Enquiries_ref_id_idx" ON "crm_Enquiries"("ref_id");
CREATE INDEX IF NOT EXISTS "crm_Enquiries_tracking_token_idx" ON "crm_Enquiries"("tracking_token");
CREATE INDEX IF NOT EXISTS "crm_Enquiries_mobile_idx" ON "crm_Enquiries"("mobile");
CREATE INDEX IF NOT EXISTS "crm_Enquiries_email_idx" ON "crm_Enquiries"("email");
CREATE INDEX IF NOT EXISTS "crm_Enquiries_createdAt_idx" ON "crm_Enquiries"("createdAt");
CREATE INDEX IF NOT EXISTS "crm_Enquiries_lead_id_idx" ON "crm_Enquiries"("lead_id");
CREATE INDEX IF NOT EXISTS "crm_Enquiries_opportunity_id_idx" ON "crm_Enquiries"("opportunity_id");

CREATE INDEX IF NOT EXISTS "crm_EnquiryNotes_enquiry_id_idx" ON "crm_EnquiryNotes"("enquiry_id");
CREATE INDEX IF NOT EXISTS "crm_EnquiryNotes_createdAt_idx" ON "crm_EnquiryNotes"("createdAt");

CREATE INDEX IF NOT EXISTS "crm_EnquiryAttachments_enquiry_id_idx" ON "crm_EnquiryAttachments"("enquiry_id");
CREATE INDEX IF NOT EXISTS "crm_EnquiryAttachments_createdAt_idx" ON "crm_EnquiryAttachments"("createdAt");

CREATE UNIQUE INDEX IF NOT EXISTS "crm_Territories_state_district_key" ON "crm_Territories"("state", "district");
CREATE INDEX IF NOT EXISTS "crm_Territories_state_idx" ON "crm_Territories"("state");
CREATE INDEX IF NOT EXISTS "crm_Territories_status_idx" ON "crm_Territories"("status");

CREATE UNIQUE INDEX IF NOT EXISTS "crm_EnquiryStages_type_name_key" ON "crm_EnquiryStages"("type", "name");
CREATE INDEX IF NOT EXISTS "crm_EnquiryStages_type_idx" ON "crm_EnquiryStages"("type");
CREATE INDEX IF NOT EXISTS "crm_EnquiryStages_is_active_idx" ON "crm_EnquiryStages"("is_active");

CREATE INDEX IF NOT EXISTS "crm_EnquiryAssignmentRules_type_idx" ON "crm_EnquiryAssignmentRules"("type");
CREATE INDEX IF NOT EXISTS "crm_EnquiryAssignmentRules_state_idx" ON "crm_EnquiryAssignmentRules"("state");
CREATE INDEX IF NOT EXISTS "crm_EnquiryAssignmentRules_assignee_id_idx" ON "crm_EnquiryAssignmentRules"("assignee_id");
CREATE INDEX IF NOT EXISTS "crm_EnquiryAssignmentRules_is_active_idx" ON "crm_EnquiryAssignmentRules"("is_active");

DO $$ BEGIN
  ALTER TABLE "crm_Enquiries" ADD CONSTRAINT "crm_Enquiries_assigned_to_fkey"
    FOREIGN KEY ("assigned_to") REFERENCES "Users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "crm_Enquiries" ADD CONSTRAINT "crm_Enquiries_lead_id_fkey"
    FOREIGN KEY ("lead_id") REFERENCES "crm_Leads"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "crm_Enquiries" ADD CONSTRAINT "crm_Enquiries_opportunity_id_fkey"
    FOREIGN KEY ("opportunity_id") REFERENCES "crm_Opportunities"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "crm_Enquiries" ADD CONSTRAINT "crm_Enquiries_account_id_fkey"
    FOREIGN KEY ("account_id") REFERENCES "crm_Accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "crm_Enquiries" ADD CONSTRAINT "crm_Enquiries_contact_id_fkey"
    FOREIGN KEY ("contact_id") REFERENCES "crm_Contacts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "crm_EnquiryNotes" ADD CONSTRAINT "crm_EnquiryNotes_enquiry_id_fkey"
    FOREIGN KEY ("enquiry_id") REFERENCES "crm_Enquiries"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "crm_EnquiryAttachments" ADD CONSTRAINT "crm_EnquiryAttachments_enquiry_id_fkey"
    FOREIGN KEY ("enquiry_id") REFERENCES "crm_Enquiries"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
