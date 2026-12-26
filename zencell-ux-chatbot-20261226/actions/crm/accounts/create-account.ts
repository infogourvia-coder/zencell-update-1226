"use server";
import { prismadb } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { inngest } from "@/inngest/client";
import { writeAuditLog } from "@/lib/audit-log";
import { requireAuthenticated, AuthenticationError } from "@/lib/authz";

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export const createAccount = async (data: {
  name: string;
  office_phone?: string;
  website?: string;
  fax?: string;
  company_id?: string;
  vat?: string;
  email?: string;
  billing_street?: string;
  billing_postal_code?: string;
  billing_city?: string;
  billing_state?: string;
  billing_country?: string;
  shipping_street?: string;
  shipping_postal_code?: string;
  shipping_city?: string;
  shipping_state?: string;
  shipping_country?: string;
  description?: string;
  assigned_to?: string;
  status?: string;
  annual_revenue?: string;
  member_of?: string;
  industry?: string;
  // Pharma/commercial (Phase 2)
  customer_type?: string;
  gstin?: string;
  drug_license_no?: string;
  drug_license_expiry?: string;
  state?: string;
  district?: string;
  pincode?: string;
  marg_party_code?: string;
  marg_last_invoice_no?: string;
  marg_last_invoice_amount?: string;
}) => {
  // Plain create: the row is owned by its creator, so authentication is
  // sufficient — no object-level write assert needed.
  let user;
  try {
    user = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    throw e;
  }

  const { name } = data;
  if (!name) return { error: "name is required" };
  if (data.gstin && !GSTIN_RE.test(data.gstin.trim().toUpperCase())) {
    return { error: "Invalid GSTIN format" };
  }

  try {
    const account = await prismadb.crm_Accounts.create({
      data: {
        v: 0,
        createdBy: user.id,
        updatedBy: user.id,
        ...data,
        gstin: data.gstin ? data.gstin.trim().toUpperCase() : undefined,
        drug_license_expiry: data.drug_license_expiry ? new Date(data.drug_license_expiry) : undefined,
        assigned_to: data.assigned_to || user.id,
        industry: data.industry || undefined,
        status: data.status || "Active",
      },
    });
    await writeAuditLog({
      entityType: "account",
      entityId: account.id,
      action: "created",
      changes: null,
      userId: user.id,
    });
    void inngest.send({ name: "crm/account.saved", data: { record_id: account.id } });
    revalidatePath("/[locale]/(routes)/crm/accounts", "page");
    return { data: account };
  } catch (error) {
    console.log("[CREATE_ACCOUNT]", error);
    return { error: "Failed to create account" };
  }
};
