-- Phase 2: Pharma domain (additive only)
-- Products: pharma catalogue fields
ALTER TABLE "crm_Products" ADD COLUMN IF NOT EXISTS "composition" TEXT;
ALTER TABLE "crm_Products" ADD COLUMN IF NOT EXISTS "dosage_form" TEXT;
ALTER TABLE "crm_Products" ADD COLUMN IF NOT EXISTS "strength" TEXT;
ALTER TABLE "crm_Products" ADD COLUMN IF NOT EXISTS "pack_size" TEXT;
ALTER TABLE "crm_Products" ADD COLUMN IF NOT EXISTS "therapeutic_category" TEXT;
ALTER TABLE "crm_Products" ADD COLUMN IF NOT EXISTS "mrp" DECIMAL(18,2);
ALTER TABLE "crm_Products" ADD COLUMN IF NOT EXISTS "ptr" DECIMAL(18,2);
ALTER TABLE "crm_Products" ADD COLUMN IF NOT EXISTS "hsn_code" TEXT;
ALTER TABLE "crm_Products" ADD COLUMN IF NOT EXISTS "schedule" TEXT;
ALTER TABLE "crm_Products" ADD COLUMN IF NOT EXISTS "shelf_life" TEXT;

-- Accounts: pharma/commercial fields
ALTER TABLE "crm_Accounts" ADD COLUMN IF NOT EXISTS "customer_type" TEXT;
ALTER TABLE "crm_Accounts" ADD COLUMN IF NOT EXISTS "gstin" TEXT;
ALTER TABLE "crm_Accounts" ADD COLUMN IF NOT EXISTS "drug_license_no" TEXT;
ALTER TABLE "crm_Accounts" ADD COLUMN IF NOT EXISTS "drug_license_expiry" TIMESTAMP(3);
ALTER TABLE "crm_Accounts" ADD COLUMN IF NOT EXISTS "state" TEXT;
ALTER TABLE "crm_Accounts" ADD COLUMN IF NOT EXISTS "district" TEXT;
ALTER TABLE "crm_Accounts" ADD COLUMN IF NOT EXISTS "pincode" TEXT;
ALTER TABLE "crm_Accounts" ADD COLUMN IF NOT EXISTS "marg_party_code" TEXT;
ALTER TABLE "crm_Accounts" ADD COLUMN IF NOT EXISTS "marg_last_invoice_no" TEXT;
ALTER TABLE "crm_Accounts" ADD COLUMN IF NOT EXISTS "marg_last_invoice_amount" TEXT;

-- Opportunities: Marg ERP reference (manual)
ALTER TABLE "crm_Opportunities" ADD COLUMN IF NOT EXISTS "marg_party_code" TEXT;
ALTER TABLE "crm_Opportunities" ADD COLUMN IF NOT EXISTS "marg_last_invoice_no" TEXT;
ALTER TABLE "crm_Opportunities" ADD COLUMN IF NOT EXISTS "marg_last_invoice_amount" TEXT;
