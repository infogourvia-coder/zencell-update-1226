"use server";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireAuthenticated, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { assertCanWriteEnquiry } from "./get-enquiries";

const schema = z.object({
  enquiryId: z.string().uuid(),
  body: z.string().trim().min(1).max(5000),
  isInternal: z.boolean().default(true),
});

export async function addEnquiryNote(raw: unknown) {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { error: "Invalid note" };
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
    const note = await prismadb.crm_EnquiryNotes.create({
      data: {
        enquiry_id: parsed.data.enquiryId,
        author_id: user.id,
        author_name: null,
        body: parsed.data.body,
        is_internal: parsed.data.isInternal,
      },
    });
    revalidatePath(`/[locale]/(routes)/crm/enquiries/${parsed.data.enquiryId}`, "page");
    return { data: note };
  } catch (error) {
    console.error("[ADD_ENQUIRY_NOTE]", error);
    return { error: "Failed to add note" };
  }
}
