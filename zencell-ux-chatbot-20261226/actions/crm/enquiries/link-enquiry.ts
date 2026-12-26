"use server";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireAuthenticated, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { assertCanWriteEnquiry } from "./get-enquiries";

const schema = z.object({
  enquiryId: z.string().uuid(),
  lead_id: z.string().uuid().optional().nullable(),
  account_id: z.string().uuid().optional().nullable(),
  contact_id: z.string().uuid().optional().nullable(),
  opportunity_id: z.string().uuid().optional().nullable(),
});

export async function linkEnquiry(raw: unknown) {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { error: "Invalid link data" };
  let user;
  try {
    user = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    throw e;
  }
  try {
    await assertCanWriteEnquiry(user, parsed.data.enquiryId);
  } catch (e) {
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }
  try {
    const data: any = {};
    if ("lead_id" in parsed.data) data.lead_id = parsed.data.lead_id ?? null;
    if ("account_id" in parsed.data) data.account_id = parsed.data.account_id ?? null;
    if ("contact_id" in parsed.data) data.contact_id = parsed.data.contact_id ?? null;
    if ("opportunity_id" in parsed.data) data.opportunity_id = parsed.data.opportunity_id ?? null;
    const row = await prismadb.crm_Enquiries.update({ where: { id: parsed.data.enquiryId }, data });
    revalidatePath(`/[locale]/(routes)/crm/enquiries/${parsed.data.enquiryId}`, "page");
    return { data: row };
  } catch (error) {
    console.error("[LINK_ENQUIRY]", error);
    return { error: "Failed to link enquiry" };
  }
}
