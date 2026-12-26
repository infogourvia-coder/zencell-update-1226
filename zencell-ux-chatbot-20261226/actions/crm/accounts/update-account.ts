"use server";
import { prismadb } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { inngest } from "@/inngest/client";
import { writeAuditLog, diffObjects } from "@/lib/audit-log";
import {
  requireAuthenticated,
  assertCanWriteAccount,
  AuthenticationError,
  AuthorizationError,
} from "@/lib/authz";

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export const updateAccount = async (data: {
  id: string;
  name?: string;
  office_phone?: string | null;
  website?: string | null;
  fax?: string | null;
  company_id?: string;
  vat?: string | null;
  email?: string;
  billing_street?: string;
  billing_postal_code?: string;
  billing_city?: string;
  billing_state?: string | null;
  billing_country?: string;
  shipping_street?: string | null;
  shipping_postal_code?: string | null;
  shipping_city?: string | null;
  shipping_state?: string | null;
  shipping_country?: string | null;
  description?: string | null;
  assigned_to?: string;
  status?: string | null;
  annual_revenue?: string | null;
  member_of?: string | null;
  industry?: string;
  // Pharma/commercial (Phase 2)
  customer_type?: string | null;
  gstin?: string | null;
  drug_license_no?: string | null;
  drug_license_expiry?: string | null;
  state?: string | null;
  district?: string | null;
  pincode?: string | null;
  marg_party_code?: string | null;
  marg_last_invoice_no?: string | null;
  marg_last_invoice_amount?: string | null;
}) => {
  const { id, ...rest } = data;
  if (!id) return { error: "id is required" };
  if (rest.gstin && !GSTIN_RE.test(rest.gstin.trim().toUpperCase())) {
    return { error: "Invalid GSTIN format" };
  }

  let user;
  try {
    user = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    throw e;
  }
  try {
    await assertCanWriteAccount(user, id);
  } catch (e) {
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  try {
    const before = await prismadb.crm_Accounts.findUnique({ where: { id, deletedAt: null } });
    const normalized = {
      ...rest,
      gstin: rest.gstin ? rest.gstin.trim().toUpperCase() : rest.gstin,
      drug_license_expiry: rest.drug_license_expiry ? new Date(rest.drug_license_expiry) : rest.drug_license_expiry === null ? null : undefined,
    };
    const account = await prismadb.crm_Accounts.update({
      where: { id },
      data: {
        v: 0,
        updatedBy: user.id,
        ...normalized,
      },
    });
    const changes = before ? diffObjects(
      before as Record<string, unknown>,
      account as Record<string, unknown>
    ) : null;
    await writeAuditLog({
      entityType: "account",
      entityId: account.id,
      action: "updated",
      changes,
      userId: user.id,
    });
    void inngest.send({ name: "crm/account.saved", data: { record_id: account.id } });
    revalidatePath("/[locale]/(routes)/crm/accounts", "page");
    return { data: account };
  } catch (error) {
    console.log("[UPDATE_ACCOUNT]", error);
    return { error: "Failed to update account" };
  }
};
