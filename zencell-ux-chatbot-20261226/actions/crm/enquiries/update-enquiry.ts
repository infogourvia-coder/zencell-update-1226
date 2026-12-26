"use server";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { writeAuditLog, diffObjects } from "@/lib/audit-log";
import { requireAuthenticated, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { assertCanWriteEnquiry } from "./get-enquiries";
import { CUSTOMER_VISIBLE_STATUSES } from "@/lib/enquiries";

const updateSchema = z.object({
  id: z.string().uuid(),
  stage: z.string().trim().min(1).max(120).optional(),
  status: z.string().trim().min(1).max(60).optional(),
  customer_visible_status: z.enum(CUSTOMER_VISIBLE_STATUSES).optional(),
  customer_visible_message: z.string().trim().max(2000).optional().nullable(),
  assigned_to: z.string().uuid().optional().nullable(),
  notes: z.string().trim().max(5000).optional().nullable(),
  lead_id: z.string().uuid().optional().nullable(),
  account_id: z.string().uuid().optional().nullable(),
  contact_id: z.string().uuid().optional().nullable(),
  opportunity_id: z.string().uuid().optional().nullable(),
  territory_wanted: z.string().trim().max(200).optional().nullable(),
  product_category: z.string().trim().max(200).optional().nullable(),
});

export async function updateEnquiry(raw: unknown) {
  const parsed = updateSchema.safeParse(raw);
  if (!parsed.success) return { error: "Invalid data" };
  const data = parsed.data;

  let user;
  try {
    user = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    throw e;
  }
  try {
    await assertCanWriteEnquiry(user, data.id);
  } catch (e) {
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  try {
    const before = await prismadb.crm_Enquiries.findUnique({ where: { id: data.id } });
    if (!before) return { error: "Not found" };

    const updateData: any = {};
    if (data.stage !== undefined) updateData.stage = data.stage;
    if (data.status !== undefined) updateData.status = data.status;
    if (data.customer_visible_status !== undefined) updateData.customer_visible_status = data.customer_visible_status;
    if (data.customer_visible_message !== undefined) updateData.customer_visible_message = data.customer_visible_message || null;
    if (data.assigned_to !== undefined) updateData.assigned_to = data.assigned_to || null;
    if (data.lead_id !== undefined) updateData.lead_id = data.lead_id || null;
    if (data.account_id !== undefined) updateData.account_id = data.account_id || null;
    if (data.contact_id !== undefined) updateData.contact_id = data.contact_id || null;
    if (data.opportunity_id !== undefined) updateData.opportunity_id = data.opportunity_id || null;
    if (data.territory_wanted !== undefined) updateData.territory_wanted = data.territory_wanted || null;
    if (data.product_category !== undefined) updateData.product_category = data.product_category || null;

    const updated = await prismadb.crm_Enquiries.update({
      where: { id: data.id },
      data: updateData,
    });

    if (data.notes) {
      await prismadb.crm_EnquiryNotes.create({
        data: {
          enquiry_id: data.id,
          author_id: user.id,
          author_name: (user as any).name ?? null,
          body: data.notes,
          is_internal: true,
        },
      });
    }

    await writeAuditLog({
      entityType: "enquiry",
      entityId: data.id,
      action: "updated",
      changes: diffObjects(before as any, updated as any),
      userId: user.id,
    });

    revalidatePath("/[locale]/(routes)/crm/enquiries", "page");
    revalidatePath(`/[locale]/(routes)/crm/enquiries/${data.id}`, "page");
    return { data: updated };
  } catch (error) {
    console.error("[UPDATE_ENQUIRY]", error);
    return { error: "Failed to update enquiry" };
  }
}

